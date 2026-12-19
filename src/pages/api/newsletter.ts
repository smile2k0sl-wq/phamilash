import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  readJsonBodyLimited,
} from '../../lib/security/rate-limit';
import { isHoneypotTriggered, verifyTurnstileToken } from '../../lib/security/turnstile';

interface NewsletterBody {
  email?: string;
  source?: 'popup' | 'footer';
  turnstileToken?: string;
  website?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const rl = checkRateLimit({
      key: `newsletter:${getClientIp(request)}`,
      limit: 10,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl.retryAfterSeconds);
    }
    const parsed = await readJsonBodyLimited<NewsletterBody>(request, 16_384);
    if (!parsed.ok) {
      return new Response(JSON.stringify({ ok: false, error: parsed.error }), {
        status: parsed.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const body = parsed.data;
    if (isHoneypotTriggered(body as Record<string, unknown>)) {
      return new Response(JSON.stringify({ ok: true, message: 'Subscribed.' }), {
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

    if (!email || !email.includes('@')) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Please enter a valid email address.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    await repo.addNewsletterSubscriber({
      email,
      source: body.source === 'popup' ? 'popup' : 'footer',
    });

    return new Response(
      JSON.stringify({
        ok: true,
        couponCode: 'WELCOME10',
        message:
          body.source === 'popup'
            ? 'Welcome to Phami Lash! Use code WELCOME10 for 10% off your first order.'
            : 'Thank you for subscribing! Check your inbox for studio launches and offers.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Unable to subscribe right now.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
