import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { getActiveWorkspaceId } from '@/features/discovery/services/catalog-repository';
import { CareerExportVaultSchema } from '@/features/community/schemas';
import { logCommunityActivityNonFatal } from '@/features/community/services/community-repository';

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = CareerExportVaultSchema.safeParse(rawBody);
    if (!parsed.success) {
      const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
      return NextResponse.json({ error: 'Validation failed.', details }, { status: 422 });
    }

    const { kind, title, summary, contentMd, tags, reportId } = parsed.data;
    const workspaceId = await getActiveWorkspaceId(user.id);

    const { data: item, error } = await supabase
      .from('knowledge_vault_items')
      .insert({
        user_id: user.id,
        workspace_id: workspaceId,
        source_pillar: 'community',
        item_kind: kind === 'roadmap' ? 'portfolio_item' : 'research_note',
        title,
        summary,
        tags,
        payload: {
          careerExportKind: kind,
          reportId: reportId ?? null,
          contentMd,
          exportedAt: new Date().toISOString(),
        },
      })
      .select('*')
      .single();

    if (error || !item) {
      console.error('[career/export-vault POST]', error);
      return NextResponse.json(
        { error: 'Failed to export to Knowledge Vault.' },
        { status: 500 }
      );
    }

    await logCommunityActivityNonFatal({
      user,
      action: 'career_exported_to_vault',
      metadata: {
        vault_item_id: String(item.id),
        kind,
        title,
      },
    });

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    console.error('[career/export-vault POST]', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
