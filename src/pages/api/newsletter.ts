import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';

interface NewsletterBody {
  email?: string;
  source?: 'popup' | 'footer';
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as NewsletterBody;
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
            ? 'Welcome to Phamilash! Use code WELCOME10 for 10% off your first order.'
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
