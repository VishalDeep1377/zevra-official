import { createHash } from 'node:crypto';
import { getRedisClient } from '@/lib/ratelimit';

export interface WebSearchResultItem {
  title: string;
  url: string;
  content: string;
}

export async function runTavilyWebSearch(
  query: string,
  signal?: AbortSignal
): Promise<WebSearchResultItem[]> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return [];

  const normalized = query.trim().toLowerCase().replace(/\s+/g, ' ');
  const cacheKey = `intelligence:tavily:v1:${createHash('sha256').update(normalized).digest('hex').slice(0, 24)}`;
  const redis = getRedisClient();

  if (redis) {
    try {
      const cached = await redis.get<WebSearchResultItem[]>(cacheKey);
      if (Array.isArray(cached)) return cached;
    } catch {
      // Non-fatal
    }
  }

  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query: query.slice(0, 240),
        search_depth: 'basic',
        max_results: 5,
      }),
    });

    if (!res.ok) return [];
    const data = (await res.json()) as {
      results?: Array<{ title?: string; url?: string; content?: string }>;
    };

    const items: WebSearchResultItem[] = (data.results ?? [])
      .filter((r) => r.url && r.title)
      .slice(0, 5)
      .map((r) => ({
        title: String(r.title),
        url: String(r.url),
        content: String(r.content ?? '').slice(0, 420),
      }));

    if (redis && items.length > 0) {
      try {
        await redis.set(cacheKey, items, { ex: 6 * 60 * 60 });
      } catch {
        // Non-fatal
      }
    }

    return items;
  } catch {
    return [];
  }
}
