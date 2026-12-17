import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';

interface NotifyBody {
  email?: string;
  variantId?: string;
  sku?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as NotifyBody;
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
