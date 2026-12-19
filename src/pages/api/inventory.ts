import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '../../lib/security/rate-limit';

export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit({
    key: `inventory:${getClientIp(request)}`,
    limit: 60,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const rawIds = url.searchParams.get('ids') ?? '';
  const variantIds = Array.from(
    new Set(
      rawIds
        .split(',')
        .map((id) => id.trim())
        .filter(Boolean),
    ),
  ).slice(0, 100);

  if (variantIds.length === 0) {
    return new Response(
      JSON.stringify({ items: [], timestamp: new Date().toISOString() }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      },
    );
  }

  const { repo } = await resolveCommerceRepository();
  const items = await repo.getInventoryByVariantIds(variantIds);

  return new Response(
    JSON.stringify({ items, timestamp: new Date().toISOString() }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
};
