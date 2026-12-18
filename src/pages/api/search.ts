import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';

export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') ?? '').trim();
  const { repo } = await resolveCommerceRepository();
  const result = await repo.searchStorefront(q);

  return new Response(
    JSON.stringify({
      query: result.query,
      products: result.products.slice(0, 6),
      totalProducts: result.products.length,
      collections: result.collections.slice(0, 4),
      articles: result.articles.slice(0, 3),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'public, max-age=30, s-maxage=120, stale-while-revalidate=600',
      },
    },
  );
};
