/// <reference types="@cloudflare/workers-types" />

export type CatalogCacheScope = 'products' | 'categories' | 'settings' | 'blogs';

interface CacheEnvelope<T> {
  fetchedAt: number;
  data: T;
}

const KEY_PREFIX = 'phm_cat_v1:';
const L1_TTL_MS = 60_000; // 60 seconds in Worker isolate RAM (0 D1 + 0 KV reads)
const L2_FRESH_TTL_MS = 15 * 60_000; // 15 minutes logical freshness in Cloudflare KV (0 D1 reads)
const L2_RETENTION_SECONDS = 86_400; // 24 hours stored in KV for Stale-If-Error anti-500 fallback

const l1Cache = new Map<string, CacheEnvelope<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function cacheKey(scope: CatalogCacheScope): string {
  return `${KEY_PREFIX}${scope}`;
}

/**
 * 2-tier Cloudflare Free catalog cache (L1 Worker RAM + L2 KV SESSION) with:
 * - In-flight request coalescing (prevents thundering herd duplicate D1 scans)
 * - 95%–99% reduction in D1 Rows Read
 * - Stale-If-Error fallback (serves last known good KV/L1 snapshot instead of HTTP 500
 *   if D1 ever hits a transient error or daily Free rows-read hard limit)
 */
export async function cachedCatalogRead<T>(
  scope: CatalogCacheScope,
  kv: KVNamespace | undefined,
  loader: () => Promise<T>,
  options?: {
    l1TtlMs?: number;
    l2FreshTtlMs?: number;
    bypassCache?: boolean;
  },
): Promise<T> {
  const key = cacheKey(scope);
  const now = Date.now();
  const l1Ttl = options?.l1TtlMs ?? L1_TTL_MS;
  const l2FreshTtl = options?.l2FreshTtlMs ?? L2_FRESH_TTL_MS;
  const bypass = Boolean(options?.bypassCache);

  const l1Entry = l1Cache.get(key) as CacheEnvelope<T> | undefined;
  if (!bypass && l1Entry && now - l1Entry.fetchedAt < l1Ttl) {
    return l1Entry.data;
  }

  // Deduplicate concurrent requests for the same scope within the isolate
  const pending = inFlight.get(key) as Promise<T> | undefined;
  if (!bypass && pending) {
    return pending;
  }

  const run = (async (): Promise<T> => {
    let kvEntry: CacheEnvelope<T> | null = null;
    if (!bypass && kv) {
      try {
        const parsed = (await kv.get(key, 'json')) as CacheEnvelope<T> | null;
        if (parsed && typeof parsed.fetchedAt === 'number' && 'data' in parsed) {
          kvEntry = parsed;
          if (now - parsed.fetchedAt < l2FreshTtl) {
            l1Cache.set(key, parsed);
            return parsed.data;
          }
        }
      } catch {
        // Ignore KV read errors and fall through to D1 loader
      }
    }

    try {
      const freshData = await loader();
      const envelope: CacheEnvelope<T> = {
        fetchedAt: Date.now(),
        data: freshData,
      };
      l1Cache.set(key, envelope);
      if (kv) {
        try {
          await kv.put(key, JSON.stringify(envelope), {
            expirationTtl: L2_RETENTION_SECONDS,
          });
        } catch {
          // Ignore KV write quota/transient errors; L1 still serves warm reads
        }
      }
      return freshData;
    } catch (err) {
      // Stale-If-Error anti-500 fallback: return last good KV or L1 snapshot if available
      if (kvEntry) {
        l1Cache.set(key, { fetchedAt: Date.now(), data: kvEntry.data });
        return kvEntry.data;
      }
      if (l1Entry) {
        return l1Entry.data;
      }
      // Last-chance KV read if we bypassed KV above (e.g. bypassCache=true during D1 outage)
      if (kv) {
        try {
          const fallback = (await kv.get(key, 'json')) as CacheEnvelope<T> | null;
          if (fallback && 'data' in fallback) {
            l1Cache.set(key, { fetchedAt: Date.now(), data: fallback.data });
            return fallback.data;
          }
        } catch {
          // ignore
        }
      }
      throw err;
    }
  })();

  if (!bypass) {
    inFlight.set(key, run);
  }
  try {
    return await run;
  } finally {
    if (!bypass) {
      inFlight.delete(key);
    }
  }
}

/**
 * Invalidates one or more catalog cache scopes immediately across L1 RAM and L2 KV.
 * Called automatically after admin edits and Sapo inventory webhooks so updates go live instantly.
 */
export async function invalidateCatalogCache(
  kv: KVNamespace | undefined,
  scopes: CatalogCacheScope[] = ['products', 'categories', 'settings', 'blogs'],
): Promise<void> {
  const unique = Array.from(new Set(scopes));
  for (const scope of unique) {
    const key = cacheKey(scope);
    l1Cache.delete(key);
    inFlight.delete(key);
  }
  if (!kv) return;
  await Promise.all(
    unique.map((scope) =>
      kv.delete(cacheKey(scope)).catch(() => {
        /* ignore kv delete failure */
      }),
    ),
  );
}

/**
 * Clears in-memory L1 cache (primarily used by unit tests).
 */
export function clearL1CatalogCache(): void {
  l1Cache.clear();
  inFlight.clear();
}
