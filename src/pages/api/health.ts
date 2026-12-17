import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';

export const GET: APIRoute = async () => {
  const { repo, mode } = await resolveCommerceRepository();
  const [products, categories, settings] = await Promise.all([
    repo.getProducts(),
    repo.getCategories(),
    repo.getSiteSettings(),
  ]);

  return new Response(
    JSON.stringify({
      status: 'ok',
      dataSource: mode,
      productCount: products.length,
      categoryCount: categories.length,
      featureFlags: settings.featureFlags,
      timestamp: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
};
