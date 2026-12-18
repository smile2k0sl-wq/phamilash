import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';
import { isHoneypotTriggered, verifyTurnstileToken } from '../../lib/security/turnstile';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      productId?: string;
      authorName?: string;
      rating?: number;
      title?: string;
      body?: string;
      turnstileToken?: string;
      website?: string;
    };

    if (isHoneypotTriggered(body as Record<string, unknown>)) {
      return new Response(JSON.stringify({ ok: true, message: 'Submitted.' }), {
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

    if (
      !body.productId ||
      !body.authorName?.trim() ||
      !body.title?.trim() ||
      !body.body?.trim()
    ) {
      return new Response(
        JSON.stringify({ ok: false, error: 'All review fields are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    const review = await repo.createReview({
      productId: body.productId,
      authorName: body.authorName,
      rating: Number(body.rating ?? 5),
      title: body.title,
      body: body.body,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        review,
        message: 'Thank you! Your review has been submitted and is awaiting studio moderation.',
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Unable to submit review.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
