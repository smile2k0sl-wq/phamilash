import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  readJsonBodyLimited,
} from '../../lib/security/rate-limit';
import { isHoneypotTriggered, verifyTurnstileToken } from '../../lib/security/turnstile';

interface NotifyBody {
  email?: string;
  variantId?: string;
  sku?: string;
  turnstileToken?: string;
  website?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const rl = checkRateLimit({
      key: `notify:${getClientIp(request)}`,
      limit: 12,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl.retryAfterSeconds);
    }
    const parsed = await readJsonBodyLimited<NotifyBody>(request, 16_384);
    if (!parsed.ok) {
      return new Response(JSON.stringify({ ok: false, error: parsed.error }), {
        status: parsed.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const body = parsed.data;
    if (isHoneypotTriggered(body as Record<string, unknown>)) {
      return new Response(JSON.stringify({ ok: true, message: 'Recorded.' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const turnstile = await verifyTurnstileToken({
      token: body.turnstileToken,
      remoteIp: request.headers.get('CF-Connecting-IP'),
    });
    if (!turnstile.ok) {
      return new Response(
        JSON.stringify({ ok: false, error: turnstile.error }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const email = (body.email ?? '').trim().toLowerCase();
    const sku = (body.sku ?? '').trim();
    const variantId = (body.variantId ?? '').trim();

    if (!email || !email.includes('@') || !sku) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Please enter a valid email address.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    await repo.addBackInStockSubscription({ variantId, sku, email });

    return new Response(
      JSON.stringify({
        ok: true,
        message: `You're on the list! We will email ${email} as soon as ${sku} is restocked.`,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Unable to submit request.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
