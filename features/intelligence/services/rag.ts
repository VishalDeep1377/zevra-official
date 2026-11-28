import { GoogleGenAI } from '@google/genai';
import { extractText } from 'unpdf';
import type { SupabaseClient } from '@supabase/supabase-js';

export interface PdfChunkInput {
  pageNumber: number;
  chunkIndex: number;
  content: string;
}

export interface MatchedChunk {
  id: string;
  document_id: string;
  file_name: string;
  page_number: number;
  chunk_index: number;
  content: string;
  similarity: number;
}

const MAX_CHUNKS_PER_PDF = 100;
const CHUNK_SIZE = 800;
const CHUNK_OVERLAP = 120;
const EMBED_BATCH_SIZE = 20;

export async function extractPdfPages(buffer: ArrayBuffer): Promise<{
  pages: string[];
  totalPages: number;
}> {
  const { text, totalPages } = await extractText(new Uint8Array(buffer), {
    mergePages: false,
  });
  const pages = Array.isArray(text) ? text : [String(text ?? '')];
  return { pages, totalPages: totalPages || pages.length };
}

export function chunkPdfPages(pages: string[]): PdfChunkInput[] {
  const chunks: PdfChunkInput[] = [];
  let globalIdx = 0;

  for (let p = 0; p < pages.length; p++) {
    const pageNum = p + 1;
    const raw = (pages[p] ?? '').replace(/\s+/g, ' ').trim();
    if (!raw) continue;

    let offset = 0;
    while (offset < raw.length && chunks.length < MAX_CHUNKS_PER_PDF) {
      const slice = raw.slice(offset, offset + CHUNK_SIZE).trim();
      if (slice.length > 20) {
        chunks.push({
          pageNumber: pageNum,
          chunkIndex: globalIdx++,
          content: slice,
        });
      }
      if (offset + CHUNK_SIZE >= raw.length) break;
      offset += CHUNK_SIZE - CHUNK_OVERLAP;
    }

    if (chunks.length >= MAX_CHUNKS_PER_PDF) break;
  }

  return chunks;
}

async function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function embedTexts768(texts: string[]): Promise<number[][]> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is required for embeddings.');
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001';
  const allVectors: number[][] = [];

  for (let i = 0; i < texts.length; i += EMBED_BATCH_SIZE) {
    const batch = texts.slice(i, i + EMBED_BATCH_SIZE);
    let success = false;
    let lastErr: unknown = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await ai.models.embedContent({
          model,
          contents: batch,
          config: {
            outputDimensionality: 768,
          },
        });

        const embeddings = res.embeddings ?? [];
        for (const emb of embeddings) {
          allVectors.push(emb.values ?? []);
        }
        success = true;
        break;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED') || msg.includes('503')) {
          const jitter = 600 + Math.floor(Math.random() * 700);
          await sleep(jitter * (attempt + 1));
          continue;
        }
        throw err;
      }
    }

    if (!success) {
      throw lastErr instanceof Error ? lastErr : new Error('Embedding batch failed.');
    }
  }

  return allVectors;
}

export async function queryRelevantChunks(params: {
  supabase: SupabaseClient;
  query: string;
  docIds: string[];
  matchCount?: number;
}): Promise<MatchedChunk[]> {
  if (params.docIds.length === 0) return [];
  try {
    const [queryVec] = await embedTexts768([params.query]);
    if (!queryVec || queryVec.length === 0) return [];

    const { data, error } = await params.supabase.rpc('match_intelligence_chunks', {
      query_embedding: queryVec,
      match_count: params.matchCount ?? 6,
      filter_doc_ids: params.docIds,
    });

    if (error || !data) return [];
    return data as MatchedChunk[];
  } catch {
    return [];
  }
}
