import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '../../../lib/security/rate-limit';

export const GET: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit({
    key: `order-lookup:${getClientIp(request)}`,
    limit: 20,
    windowSeconds: 60,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const orderNumber = (url.searchParams.get('order') ?? '').trim();
  const email = (url.searchParams.get('email') ?? '').trim();

  if (!orderNumber || !email) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Order number and email are required.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const { repo } = await resolveCommerceRepository();
  const order = await repo.getOrderByNumberAndEmail(orderNumber, email);

  if (!order) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: 'No order found matching that order number and email address.',
      }),
      { status: 404, headers: { 'Content-Type': 'application/json' } },
    );
  }

  return new Response(JSON.stringify({ ok: true, order }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
