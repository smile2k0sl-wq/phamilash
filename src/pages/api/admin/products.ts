import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { ProductUpsertInput } from '../../../lib/repositories/types';

export const POST: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as ProductUpsertInput;
    if (!body.title?.trim() || !body.slug?.trim() || !body.categoryId?.trim()) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Title, slug, and category are required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    const product = await repo.upsertProduct(body);
    return new Response(JSON.stringify({ ok: true, product }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save product.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id');
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing product id.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const { repo } = await resolveCommerceRepository();
  await repo.deleteProduct(id);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
