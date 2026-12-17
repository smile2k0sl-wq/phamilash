import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';

export const GET: APIRoute = async ({ url }) => {
  const rawIds = url.searchParams.get('ids') ?? '';
  const variantIds = rawIds
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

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
