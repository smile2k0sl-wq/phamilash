import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '../../../lib/security/rate-limit';
import { calculateLashCashSummary } from '../../../lib/utils/loyalty';

/**
 * Returns orders associated with an email address for the Customer Account Portal.
 */
export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit({
    key: `account-orders:${getClientIp(request)}`,
    limit: 20,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }
  const email = url.searchParams.get('email')?.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    return new Response(JSON.stringify({ orders: [], loyalty: calculateLashCashSummary([]) }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const { repo } = await resolveCommerceRepository();
  const allOrders = await repo.getOrders();
  const matched = allOrders.filter(
    (o) => o.customerEmail.trim().toLowerCase() === email,
  );

  return new Response(JSON.stringify({ orders: matched, loyalty: calculateLashCashSummary(matched) }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
};
