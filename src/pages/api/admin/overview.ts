import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';

export const GET: APIRoute = async () => {
  const { repo, mode } = await resolveCommerceRepository();
  const [stats, categories, products, orders, reviews, settings] =
    await Promise.all([
      repo.getAdminDashboardStats(),
      repo.getCategories(),
      repo.getAllProductsAdmin(),
      repo.getOrders(),
      repo.getAllReviewsAdmin(),
      repo.getSiteSettings(),
    ]);

  return new Response(
    JSON.stringify({
      dataSource: mode,
      stats,
      categories,
      products,
      orders,
      reviews,
      settings,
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
