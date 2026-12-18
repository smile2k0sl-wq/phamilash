import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../lib/env';
import {
  createPayPalCheckoutOrder,
  createStripeCheckoutSession,
  isPayPalConfigured,
  isStripeConfigured,
} from '../../lib/payments';
import { resolveCommerceRepository } from '../../lib/repositories';
import type { ClientCartItem } from '../../lib/types';
import { calculateServerCart } from '../../lib/utils/cart-pricing';
import { getCountryMarket } from '../../lib/utils/currency';

interface CheckoutPayload {
  items?: ClientCartItem[];
  couponCode?: string | null;
  orderNote?: string;
  countryIso2?: string;
  shippingMethod?: 'standard' | 'express' | 'pickup';
  paymentProvider?: 'paypal' | 'stripe';
  customerEmail?: string;
  customerName?: string;
  address?: string;
  city?: string;
  postalCode?: string;
}

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const body = (await request.json()) as CheckoutPayload;
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const safeItems: ClientCartItem[] = rawItems
      .filter(
        (i): i is ClientCartItem =>
          Boolean(i) &&
          typeof i.variantId === 'string' &&
          typeof i.quantity === 'number' &&
          i.quantity > 0,
      )
      .map((i) => ({
        variantId: i.variantId,
        quantity: Math.min(999, Math.floor(i.quantity)),
      }));

    if (safeItems.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Cart is empty.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (!body.customerEmail?.includes('@') || !body.customerName?.trim()) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Customer name and valid email are required.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const provider = body.paymentProvider === 'stripe' ? 'stripe' : 'paypal';
    const env = await getWorkerEnv();
    const siteOrigin = env.PUBLIC_SITE_URL || url.origin;
    const { repo } = await resolveCommerceRepository();
    const settings = await repo.getSiteSettings();
    const market = getCountryMarket(body.countryIso2 ?? 'US');

    const shippingMethod =
      body.shippingMethod === 'express'
        ? 'express'
        : body.shippingMethod === 'pickup'
          ? 'pickup'
          : 'standard';

    // Authoritative server-side USD calculation & stock validation
    const calc = await calculateServerCart(repo, safeItems, {
      couponCode: body.couponCode ?? null,
      displayCurrency: market.currencyCode,
      countryIso2: market.iso2,
      shippingZonesOverride: settings.shippingZones,
      shippingMethod,
    });

    if (calc.lines.length === 0) {
      return new Response(
        JSON.stringify({ ok: false, error: 'No valid products found in cart.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const outOfStockLine = calc.lines.find((l) => !l.inStock);
    if (outOfStockLine) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: `Insufficient stock for ${outOfStockLine.title} (${outOfStockLine.sku}). Available: ${outOfStockLine.stockQuantity}.`,
        }),
        { status: 409, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const shippingCents = calc.shippingUsdCents;
    const totalDiscountCents =
      calc.tieredDiscountUsdCents + calc.couponDiscountUsdCents;
    const totalUsdCents =
      Math.max(0, calc.subtotalUsdCents - totalDiscountCents) + shippingCents;

    const pickupNotePrefix =
      shippingMethod === 'pickup'
        ? '[HCMC Go Vap Showroom Pickup - $0.00]'
        : '';
    const combinedOrderNote = [pickupNotePrefix, body.orderNote?.trim() ?? '']
      .filter(Boolean)
      .join(' ');

    // Step 1: Always persist a PENDING order in D1 BEFORE redirecting to gateway
    const pendingOrder = await repo.createOrder({
      customerEmail: body.customerEmail,
      customerName: body.customerName,
      shippingAddress: {
        address:
          body.address?.trim() ||
          (shippingMethod === 'pickup'
            ? 'Showroom Pickup — 497/4 Pham Van Chieu, Ward 13, Go Vap'
            : ''),
        city:
          body.city?.trim() ||
          (shippingMethod === 'pickup' ? 'Ho Chi Minh City' : ''),
        postalCode:
          body.postalCode?.trim() || (shippingMethod === 'pickup' ? '700000' : ''),
        country: shippingMethod === 'pickup' ? 'Vietnam' : market.country,
      },
      shippingZone: calc.freeShippingProgress.zone.id,
      orderNote: combinedOrderNote,
      displayCurrency: market.currencyCode,
      subtotalCents: calc.subtotalUsdCents,
      shippingCents,
      discountCents: totalDiscountCents,
      totalCents: totalUsdCents,
      paymentProvider: provider,
      initialPaymentStatus: 'pending',
      items: calc.lines.map((l) => ({
        variantId: l.variantId,
        sku: l.sku,
        titleSnapshot: l.title,
        variantSnapshot: l.optionLabel,
        quantity: l.quantity,
        unitPriceCents: l.unitPriceUsdCents,
      })),
    });

    // Step 2: Route to real PayPal / Stripe Sandbox-or-Live hosted checkout when keys exist
    if (provider === 'paypal' && isPayPalConfigured(env)) {
      const pp = await createPayPalCheckoutOrder(env, pendingOrder, siteOrigin);
      await repo.attachPaymentIntent(pendingOrder.id, pp.paypalOrderId);
      return new Response(
        JSON.stringify({
          ok: true,
          mode: 'redirect',
          provider: 'paypal',
          orderNumber: pendingOrder.orderNumber,
          redirectUrl: pp.approvalUrl,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (provider === 'stripe' && isStripeConfigured(env)) {
      const st = await createStripeCheckoutSession(env, pendingOrder, siteOrigin);
      await repo.attachPaymentIntent(pendingOrder.id, st.sessionId);
      return new Response(
        JSON.stringify({
          ok: true,
          mode: 'redirect',
          provider: 'stripe',
          orderNumber: pendingOrder.orderNumber,
          redirectUrl: st.checkoutUrl,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }

    // Step 3: Local Sandbox Simulator fallback (when keys are not yet in .dev.vars)
    const simIntentId = `sim_${provider}_${Date.now()}`;
    await repo.attachPaymentIntent(pendingOrder.id, simIntentId);

    return new Response(
      JSON.stringify({
        ok: true,
        mode: 'local_sandbox',
        provider,
        orderNumber: pendingOrder.orderNumber,
        redirectUrl: `/checkout/return?provider=${provider}&order=${encodeURIComponent(pendingOrder.orderNumber)}&sandbox_sim=1&token=${encodeURIComponent(simIntentId)}`,
        cancelUrl: `/checkout/cancel?provider=${provider}&order=${encodeURIComponent(pendingOrder.orderNumber)}`,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Checkout initiation failed.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
