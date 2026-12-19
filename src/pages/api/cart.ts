import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  readJsonBodyLimited,
} from '../../lib/security/rate-limit';
import type { ClientCartItem } from '../../lib/types';
import { calculateServerCart } from '../../lib/utils/cart-pricing';
import { getCountryMarket } from '../../lib/utils/currency';

interface CartRequestBody {
  items?: ClientCartItem[];
  couponCode?: string | null;
  countryIso2?: string;
}

export const POST: APIRoute = async ({ request }) => {
  try {
    const rl = checkRateLimit({
      key: `cart:${getClientIp(request)}`,
      limit: 60,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl.retryAfterSeconds);
    }

    const parsed = await readJsonBodyLimited<CartRequestBody>(request, 65_536);
    if (!parsed.ok) {
      return new Response(JSON.stringify({ error: parsed.error }), {
        status: parsed.status,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    const body = parsed.data;
    const rawItems = Array.isArray(body.items) ? body.items.slice(0, 100) : [];
    const safeItems: ClientCartItem[] = rawItems
      .filter(
        (item): item is ClientCartItem =>
          Boolean(item) &&
          typeof item.variantId === 'string' &&
          typeof item.quantity === 'number' &&
          Number.isFinite(item.quantity) &&
          item.quantity > 0,
      )
      .map((item) => ({
        variantId: item.variantId,
        quantity: Math.min(999, Math.floor(item.quantity)),
      }));

    const market = getCountryMarket(body.countryIso2 ?? 'US');
    const { repo } = await resolveCommerceRepository();
    const settings = await repo.getSiteSettings();

    const [calculation, allProducts] = await Promise.all([
      calculateServerCart(repo, safeItems, {
        couponCode: body.couponCode ?? null,
        displayCurrency: market.currencyCode,
        countryIso2: market.iso2,
        shippingZonesOverride: settings.shippingZones,
      }),
      repo.getProducts(),
    ]);

    const cartProductIds = new Set(calculation.lines.map((l) => l.productId));
    const upsells = allProducts
      .filter((p) => !cartProductIds.has(p.id))
      .sort((a, b) => a.salesRank - b.salesRank)
      .slice(0, 6);

    return new Response(
      JSON.stringify({
        cart: calculation,
        market,
        upsells,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
        },
      },
    );
  } catch {
    return new Response(
      JSON.stringify({ error: 'Invalid cart calculation request.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      },
    );
  }
};
