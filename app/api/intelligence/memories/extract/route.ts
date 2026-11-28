import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { getPrivacySettings } from '@/features/settings/services/privacy';
import {
  ensureUserProfile,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const ExtractMemorySchema = z.object({
  docIds: z.array(z.string().uuid()).min(1).max(6),
  workspaceId: z.string().optional().nullable(),
});

const ExtractedFactsSchema = z.object({
  facts: z.array(z.string().min(6).max(220)).min(1).max(4),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const parsed = ExtractMemorySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Select at least one PDF in Context Controls first.' },
      { status: 400 }
    );
  }

  const privacy = await getPrivacySettings(supabase, user.id);
  if (!privacy.allow_ai_memory) {
    return NextResponse.json({ skipped: true, memories: [] }, { status: 200 });
  }

  const { data: chunks } = await supabase
    .from('intelligence_document_chunks')
    .select('content')
    .eq('user_id', user.id)
    .in('document_id', parsed.data.docIds)
    .order('chunk_index', { ascending: true })
    .limit(6);

  const combinedText = (chunks ?? [])
    .map((c) => String(c.content))
    .join('\n\n')
    .slice(0, 4500);

  if (!combinedText) {
    return NextResponse.json(
      { error: 'No text chunks found for the selected PDF(s).' },
      { status: 404 }
    );
  }

  let facts: string[] = [];
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';
      const res = await ai.models.generateContent({
        model,
        contents: `Extract 3 concise, durable profile/project/skill memory facts from this document:\n\n${combinedText}`,
        config: {
          systemInstruction:
            'Extract 2 to 4 short standalone facts about the user, their skills, tech stack, or project requirements. Each fact should be 1 concise sentence.',
          temperature: 0.15,
          responseMimeType: 'application/json',
          responseJsonSchema: z.toJSONSchema(ExtractedFactsSchema) as Record<
            string,
            unknown
          >,
        },
      });
      if (res.text) {
        const validated = ExtractedFactsSchema.safeParse(JSON.parse(res.text));
        if (validated.success) {
          facts = validated.data.facts;
        }
      }
    } catch {
      // Fallback below
    }
  }

  if (facts.length === 0) {
    facts = [combinedText.slice(0, 180).replace(/\s+/g, ' ').trim()];
  }

  await ensureUserProfile(user);
  const safeWs = normalizeWorkspaceUuid(parsed.data.workspaceId);

  const inserts = facts.map((fact) => ({
    user_id: user.id,
    workspace_id: safeWs,
    fact_text: fact,
    category: 'pdf_extracted',
    is_enabled: true,
  }));

  const { data: savedRows, error } = await supabase
    .from('intelligence_memories')
    .insert(inserts)
    .select('*');

  if (error) {
    return NextResponse.json(
      { error: 'Unable to save extracted memories.' },
      { status: 503 }
    );
  }

  return NextResponse.json({ memories: savedRows ?? [] }, { status: 201 });
}
