import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('audio');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing audio file.' }, { status: 400 });
  }
  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ error: 'Audio clip exceeds 4 MB limit.' }, { status: 400 });
  }

  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    const upstreamForm = new FormData();
    upstreamForm.append('file', file, file.name || 'voice.webm');
    upstreamForm.append(
      'model',
      process.env.GROQ_WHISPER_MODEL || 'whisper-large-v3-turbo'
    );

    const res = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
      },
      body: upstreamForm,
    });

    if (res.ok) {
      const data = (await res.json()) as { text?: string };
      return NextResponse.json({ text: data.text?.trim() ?? '' });
    }
  }

  // Free-tier fallback: Gemini native audio transcription using GEMINI_API_KEY
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  if (!geminiKey) {
    return NextResponse.json(
      { error: 'Voice transcription requires GEMINI_API_KEY or GROQ_API_KEY.' },
      { status: 503 }
    );
  }

  try {
    const bytes = await file.arrayBuffer();
    const base64Audio = Buffer.from(bytes).toString('base64');
    const mimeType = file.type || 'audio/webm';
    const ai = new GoogleGenAI({ apiKey: geminiKey });
    const model = process.env.GEMINI_FLASH_LITE_MODEL || 'gemini-3.5-flash-lite';

    const res = await ai.models.generateContent({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            { text: 'Transcribe this spoken audio accurately. Return ONLY the transcript text.' },
            { inlineData: { mimeType, data: base64Audio } },
          ],
        },
      ],
    });

    return NextResponse.json({ text: res.text?.trim() ?? '' });
  } catch {
    return NextResponse.json(
      { error: 'Voice transcription failed. Please try speaking again.' },
      { status: 502 }
    );
  }
}
