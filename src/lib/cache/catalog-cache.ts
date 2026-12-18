/// <reference types="@cloudflare/workers-types" />

export type CatalogCacheScope =
  | 'products'
  | 'categories'
  | 'settings'
  | 'blogs'
  | 'admin_overview';

interface CacheEnvelope<T> {
  fetchedAt: number;
  data: T;
}

const KEY_PREFIX = 'phm_cat_v1:';
const EDGE_CACHE_ORIGIN = 'https://cache.phamilash.internal';
const L1_TTL_MS = 60_000; // 60s Worker isolate RAM (0 D1, 0 Edge, 0 KV)
const L2_EDGE_TTL_SECONDS = 300; // 5m Cloudflare Edge Cache API (UNLIMITED & FREE)
const L3_KV_FRESH_TTL_MS = 30 * 60_000; // 30m KV logical freshness (<200 writes/day vs 1,000 Free limit)
const L3_KV_RETENTION_SECONDS = 86_400; // 24h KV storage for Stale-If-Error anti-500 fallback

const l1Cache = new Map<string, CacheEnvelope<unknown>>();
const inFlight = new Map<string, Promise<unknown>>();

function cacheKey(scope: CatalogCacheScope): string {
  return `${KEY_PREFIX}${scope}`;
}

function edgeCacheRequest(scope: CatalogCacheScope): Request {
  return new Request(`${EDGE_CACHE_ORIGIN}/catalog/${scope}`, { method: 'GET' });
}

export function getCloudflareEdgeCache(): Cache | null {
  try {
    const c = (globalThis as unknown as { caches?: { default?: Cache } }).caches
      ?.default;
    return c && typeof c.match === 'function' && typeof c.put === 'function'
      ? c
      : null;
  } catch {
    return null;
  }
}

/**
 * 3-tier Cloudflare Free catalog cache:
 * - L1: Worker Isolate RAM (60s) -> 0 D1, 0 Edge, 0 KV reads
 * - L2: Cloudflare Edge Cache API `caches.default` (5m) -> UNLIMITED & FREE, 0 D1, 0 KV reads
 * - L3: Cloudflare KV `SESSION` (30m fresh / 24h retention) -> <200 KV writes/day + Stale-If-Error anti-500 shield
 * Also coalesces concurrent cold-start requests into 1 single D1 query.
 */
export async function cachedCatalogRead<T>(
  scope: CatalogCacheScope,
  kv: KVNamespace | undefined,
  loader: () => Promise<T>,
  options?: {
    l1TtlMs?: number;
    l2EdgeTtlSeconds?: number;
    l3KvFreshTtlMs?: number;
    useEdgeAndKv?: boolean;
    bypassCache?: boolean;
  },
): Promise<T> {
  const key = cacheKey(scope);
  const now = Date.now();
  const l1Ttl = options?.l1TtlMs ?? L1_TTL_MS;
  const l2EdgeTtlSec = options?.l2EdgeTtlSeconds ?? L2_EDGE_TTL_SECONDS;
  const l3KvFreshTtl = options?.l3KvFreshTtlMs ?? L3_KV_FRESH_TTL_MS;
  const useEdgeAndKv = options?.useEdgeAndKv ?? scope !== 'admin_overview';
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
    const edgeCache = useEdgeAndKv ? getCloudflareEdgeCache() : null;

    // L2: Cloudflare Edge Cache API (UNLIMITED & FREE)
    if (!bypass && edgeCache) {
      try {
        const edgeRes = await edgeCache.match(edgeCacheRequest(scope));
        if (edgeRes) {
          const parsed = (await edgeRes.json()) as CacheEnvelope<T> | null;
          if (parsed && typeof parsed.fetchedAt === 'number' && 'data' in parsed) {
            l1Cache.set(key, parsed);
            return parsed.data;
          }
        }
      } catch {
        // Ignore Edge Cache errors and fall through
      }
    }

    // L3: Cloudflare KV `SESSION` (30m fresh + 24h stale backup)
    let kvEntry: CacheEnvelope<T> | null = null;
    if (!bypass && useEdgeAndKv && kv) {
      try {
        const parsed = (await kv.get(key, 'json')) as CacheEnvelope<T> | null;
        if (parsed && typeof parsed.fetchedAt === 'number' && 'data' in parsed) {
          kvEntry = parsed;
          if (now - parsed.fetchedAt < l3KvFreshTtl) {
            l1Cache.set(key, parsed);
            if (edgeCache) {
              try {
                await edgeCache.put(
                  edgeCacheRequest(scope),
                  new Response(JSON.stringify(parsed), {
                    headers: {
                      'Content-Type': 'application/json',
                      'Cache-Control': `public, max-age=${l2EdgeTtlSec}`,
                    },
                  }),
                );
              } catch {
                // ignore edge put error
              }
            }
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

      if (useEdgeAndKv) {
        const serialized = JSON.stringify(envelope);
        if (edgeCache) {
          try {
            await edgeCache.put(
              edgeCacheRequest(scope),
              new Response(serialized, {
                headers: {
                  'Content-Type': 'application/json',
                  'Cache-Control': `public, max-age=${l2EdgeTtlSec}`,
                },
              }),
            );
          } catch {
            // ignore edge put failure
          }
        }
        if (kv) {
          try {
            await kv.put(key, serialized, {
              expirationTtl: L3_KV_RETENTION_SECONDS,
            });
          } catch {
            // Ignore KV write quota/transient errors; L1 + L2 still serve reads
          }
        }
      }
      return freshData;
    } catch (err) {
      // Stale-If-Error anti-500 fallback: serve last known good KV or L1 snapshot
      if (kvEntry) {
        l1Cache.set(key, { fetchedAt: Date.now(), data: kvEntry.data });
        return kvEntry.data;
      }
      if (l1Entry) {
        return l1Entry.data;
      }
      if (useEdgeAndKv && kv) {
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
 * Invalidates one or more catalog cache scopes immediately across L1 RAM,
 * L2 Cloudflare Edge Cache, and L3 KV (plus admin_overview L1).
 */
export async function invalidateCatalogCache(
  kv: KVNamespace | undefined,
  scopes: CatalogCacheScope[] = ['products', 'categories', 'settings', 'blogs'],
): Promise<void> {
  const unique = Array.from(new Set<CatalogCacheScope>([...scopes, 'admin_overview']));
  const edgeCache = getCloudflareEdgeCache();

  for (const scope of unique) {
    const key = cacheKey(scope);
    l1Cache.delete(key);
    inFlight.delete(key);
  }

  const tasks: Promise<unknown>[] = [];
  for (const scope of unique) {
    if (scope === 'admin_overview') continue;
    if (edgeCache) {
      tasks.push(
        edgeCache.delete(edgeCacheRequest(scope)).catch(() => {
          /* ignore */
        }),
      );
    }
    if (kv) {
      tasks.push(
        kv.delete(cacheKey(scope)).catch(() => {
          /* ignore */
        }),
      );
    }
  }
  if (tasks.length > 0) {
    await Promise.all(tasks);
  }
}

/**
 * Clears in-memory L1 cache (primarily used by unit tests).
 */
export function clearL1CatalogCache(): void {
  l1Cache.clear();
  inFlight.clear();
}
