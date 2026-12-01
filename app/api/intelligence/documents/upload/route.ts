import { NextResponse } from 'next/server';
import {
  chunkPdfPages,
  embedTexts768,
  extractPdfPages,
} from '@/features/intelligence/services/rag';
import {
  ensureUserProfile,
  logIntelligenceActivityNonFatal,
  normalizeWorkspaceUuid,
} from '@/features/intelligence/services/repository';
import {
  assertQuotaAvailable,
  consumeQuotaTokens,
  estimateTokensFromChars,
  formatTimeUntilReset,
} from '@/lib/quota/user-token-quota';
import { buildRateLimitHeaders, checkRateLimit } from '@/lib/ratelimit';
import { createClient } from '@/lib/supabase/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const MAX_PDF_BYTES = 4 * 1024 * 1024; // 4 MB Vercel payload limit

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  const rl = await checkRateLimit('intelligenceUpload', user.id);
  if (!rl.success) {
    return NextResponse.json(
      { error: `Upload limit reached. Wait ${rl.retryAfter}s.` },
      { status: 429, headers: buildRateLimitHeaders(rl) }
    );
  }

  const quotaCheck = await assertQuotaAvailable(user);
  if (!quotaCheck.allowed) {
    return NextResponse.json(
      {
        error: `Daily token limit (${quotaCheck.quota.tokenLimit.toLocaleString()}) reached. Resets in ${formatTimeUntilReset(quotaCheck.quota.resetsAt)}.`,
        quota: quotaCheck.quota,
      },
      { status: 429 }
    );
  }

  const formData = await request.formData().catch(() => null);
  const file = formData?.get('file');
  const workspaceIdRaw = formData?.get('workspaceId');
  const safeWorkspaceId = normalizeWorkspaceUuid(
    typeof workspaceIdRaw === 'string' ? workspaceIdRaw : null
  );

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Missing PDF file.' }, { status: 400 });
  }

  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    return NextResponse.json({ error: 'Only PDF files are supported here.' }, { status: 400 });
  }

  if (file.size > MAX_PDF_BYTES) {
    return NextResponse.json(
      { error: 'PDF exceeds the 4 MB upload limit.' },
      { status: 400 }
    );
  }

  const buffer = await file.arrayBuffer();
  const { pages, totalPages } = await extractPdfPages(buffer);
  const chunks = chunkPdfPages(pages);

  if (chunks.length === 0) {
    return NextResponse.json(
      { error: 'Could not extract selectable text from this PDF.' },
      { status: 422 }
    );
  }

  let vectors: number[][];
  try {
    vectors = await embedTexts768(chunks.map((c) => c.content));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err ?? '');
    const isRateLimit =
      msg.includes('429') ||
      msg.includes('RESOURCE_EXHAUSTED') ||
      /rate|quota/i.test(msg);

    if (isRateLimit) {
      return NextResponse.json(
        { error: 'AI embedding service is busy right now. Please retry in a few seconds.' },
        { status: 429 }
      );
    }

    console.error('[intelligence/documents/upload] embedding failed:', msg);
    return NextResponse.json(
      { error: 'Unable to index PDF embeddings right now. Please try again.' },
      { status: 502 }
    );
  }

  await ensureUserProfile(user);

  const { data: docRow, error: docErr } = await supabase
    .from('intelligence_documents')
    .insert({
      user_id: user.id,
      workspace_id: safeWorkspaceId,
      file_name: file.name,
      mime_type: 'application/pdf',
      file_size_bytes: file.size,
      page_count: totalPages,
      chunk_count: chunks.length,
      status: 'ready',
      extracted_preview: chunks[0]?.content.slice(0, 260) ?? '',
    })
    .select('*')
    .single();

  if (docErr || !docRow) {
    const code = docErr?.code ?? '';
    const msg = docErr?.message ?? 'Unknown database error';
    if (code === '42P01' || code === 'PGRST205') {
      return NextResponse.json(
        { error: 'Intelligence RAG tables not found. Run 005_intelligence_hub.sql and reload schema.' },
        { status: 503 }
      );
    }
    return NextResponse.json(
      { error: `PDF save failed (${code || 'DB'}): ${msg}` },
      { status: 500 }
    );
  }

  const chunkInserts = chunks.map((c, idx) => ({
    document_id: docRow.id,
    user_id: user.id,
    workspace_id: safeWorkspaceId,
    page_number: c.pageNumber,
    chunk_index: c.chunkIndex,
    content: c.content,
    embedding: vectors[idx],
  }));

  const { error: chunkErr } = await supabase
    .from('intelligence_document_chunks')
    .insert(chunkInserts);

  if (chunkErr) {
    await supabase
      .from('intelligence_documents')
      .update({ status: 'failed' })
      .eq('id', docRow.id);
    return NextResponse.json(
      { error: 'Failed to store vector chunks.' },
      { status: 500 }
    );
  }

  await logIntelligenceActivityNonFatal({
    userId: user.id,
    workspaceId: safeWorkspaceId,
    action: 'intelligence_pdf_indexed',
    metadata: { fileName: file.name, pages: totalPages, chunks: chunks.length },
  });

  const updatedQuota = await consumeQuotaTokens(
    user,
    estimateTokensFromChars(chunks.reduce((acc, c) => acc + c.content.length, 0))
  );

  return NextResponse.json(
    { document: docRow, quota: updatedQuota.quota },
    { status: 201 }
  );
}
