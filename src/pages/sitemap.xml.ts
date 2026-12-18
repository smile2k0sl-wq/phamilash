import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../lib/repositories';
import { listBlogArticles } from '../lib/blog/articles';

export const GET: APIRoute = async ({ url }) => {
  const origin = import.meta.env.PUBLIC_SITE_URL || url.origin;
  const { repo } = await resolveCommerceRepository();
  const [categories, products, articles] = await Promise.all([
    repo.getCategories(),
    repo.getProducts(),
    listBlogArticles(),
  ]);

  const staticPaths = [
    '/',
    '/search',
    '/cart',
    '/checkout',
    '/account',
    '/blogs/news',
    '/pages/about',
    '/pages/faq',
    '/pages/questions',
    '/pages/wholesale',
    '/pages/track-order',
    '/pages/lash-mapping-guide',
    '/pages/digital-lash-try-on',
    '/pages/shipping-policy',
    '/pages/refund-policy',
    '/pages/privacy-policy',
    '/pages/terms-and-conditions',
  ];

  const urls = [
    ...staticPaths,
    ...categories.map((c) => `/collections/${c.slug}`),
    ...products.map((p) => `/products/${p.slug}`),
    ...articles.map((a) => `/blogs/news/${a.slug}`),
  ];

  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (path) => `  <url>
    <loc>${origin}${path}</loc>
  </url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
};
