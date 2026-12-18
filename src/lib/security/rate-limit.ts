/**
 * Lightweight Cloudflare Workers Rate Limiter & Payload Size Guard.
 *
 * Uses per-isolate fixed-window buckets (zero extra D1/KV write quota cost) and
 * pairs cleanly with Cloudflare Dashboard WAF Rate Limiting Rules in production.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function getClientIp(request: Request): string {
  const cfIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfIp) return cfIp;
  const xff = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return xff || 'unknown';
}

export function checkRateLimit(params: {
  key: string;
  limit: number;
  windowSeconds: number;
  nowMs?: number;
}): RateLimitDecision {
  const now = params.nowMs ?? Date.now();
  const windowMs = Math.max(1000, params.windowSeconds * 1000);

  // Opportunistic sweep to keep isolate memory tiny
  if (buckets.size > 2000) {
    for (const [k, b] of buckets.entries()) {
      if (b.resetAt <= now) buckets.delete(k);
    }
  }

  const existing = buckets.get(params.key);
  if (!existing || existing.resetAt <= now) {
    buckets.set(params.key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, params.limit - 1),
      retryAfterSeconds: params.windowSeconds,
    };
  }

  if (existing.count >= params.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, params.limit - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

export function rateLimitExceededResponse(retryAfterSeconds: number): Response {
  return new Response(
    JSON.stringify({
      ok: false,
      code: 'RATE_LIMITED',
      error: 'Too many requests. Please wait a moment and try again.',
    }),
    {
      status: 429,
      headers: {
        'Content-Type': 'application/json',
        'Retry-After': String(Math.max(1, retryAfterSeconds)),
        'Cache-Control': 'no-store',
      },
    },
  );
}

/**
 * Reads and parses JSON body while enforcing a strict maximum payload size
 * (prevents memory exhaustion & JSON flood abuse).
 */
export async function readJsonBodyLimited<T>(
  request: Request,
  maxBytes = 65_536,
): Promise<{ ok: true; data: T } | { ok: false; status: 400 | 413; error: string }> {
  const contentLength = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(contentLength) && contentLength > maxBytes) {
    return { ok: false, status: 413, error: 'Request payload too large.' };
  }

  try {
    const raw = await request.text();
    if (raw.length > maxBytes) {
      return { ok: false, status: 413, error: 'Request payload too large.' };
    }
    if (!raw.trim()) {
      return { ok: false, status: 400, error: 'Request body is empty.' };
    }
    const parsed = JSON.parse(raw) as T;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, status: 400, error: 'JSON body must be an object.' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, status: 400, error: 'Malformed JSON body.' };
  }
}
