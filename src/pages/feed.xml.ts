import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../lib/repositories';

function escapeXml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

export const GET: APIRoute = async ({ url }) => {
  const origin = import.meta.env.PUBLIC_SITE_URL || url.origin;
  const { repo } = await resolveCommerceRepository();
  const products = await repo.getProducts();

  const itemsXml: string[] = [];

  for (const product of products) {
    for (const variant of product.variants) {
      if (!variant.isActive) continue;
      const priceUsd = (variant.priceUsdCents / 100).toFixed(2);
      const availability = variant.stockQuantity > 0 ? 'in_stock' : 'out_of_stock';
      const title = variant.optionLabel
        ? `${product.title} — ${variant.optionLabel}`
        : product.title;
      const link = `${origin}/products/${product.slug}?variant=${encodeURIComponent(variant.sku)}`;

      itemsXml.push(`    <item>
      <g:id>${escapeXml(variant.sku)}</g:id>
      <g:item_group_id>${escapeXml(product.siblingGroupId ?? product.id)}</g:item_group_id>
      <title>${escapeXml(title)}</title>
      <description>${escapeXml(product.description)}</description>
      <link>${escapeXml(link)}</link>
      <g:brand>Phami Lash</g:brand>
      <g:condition>new</g:condition>
      <g:availability>${availability}</g:availability>
      <g:price>${priceUsd} USD</g:price>
      <g:mpn>${escapeXml(variant.sku)}</g:mpn>
    </item>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Phami Lash Global Product Feed</title>
    <link>${escapeXml(origin)}</link>
    <description>Professional eyelash extension supplies (USD base pricing)</description>
${itemsXml.join('\n')}
  </channel>
</rss>`;

  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=1800, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
};
