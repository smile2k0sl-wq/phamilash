import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { VariantUpsertInput } from '../../../lib/repositories/types';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as VariantUpsertInput;
    if (!body.productId || !body.sku?.trim()) {
      return new Response(
        JSON.stringify({ ok: false, error: 'productId and SKU are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    const variant = await repo.upsertVariant(body);
    return new Response(JSON.stringify({ ok: true, variant }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save variant.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id');
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing variant id.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const { repo } = await resolveCommerceRepository();
  await repo.deleteVariant(id);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
