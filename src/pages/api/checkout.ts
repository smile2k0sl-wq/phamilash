import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../lib/env';
import {
  computeOnePaySettlement,
  gatewayDisabledJsonResponse,
  getPaymentGatewayAdapter,
  isGatewayEnabled,
  isInquiryFallbackEnabled,
  isLocalPaymentSimulatorAllowed,
  type PaymentGatewayProvider,
} from '../../lib/payments';
import { sendOrderInquiryEmail } from '../../lib/payments/email';
import { resolveCommerceRepository } from '../../lib/repositories';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
  readJsonBodyLimited,
} from '../../lib/security/rate-limit';
import { safeErrorMessage } from '../../lib/security/redact';
import type { ClientCartItem } from '../../lib/types';
import { calculateServerCart } from '../../lib/utils/cart-pricing';
import { getCountryMarket } from '../../lib/utils/currency';

export const prerender = false;

interface CheckoutPayload {
  items?: ClientCartItem[];
  couponCode?: string | null;
  orderNote?: string;
  countryIso2?: string;
  shippingMethod?: 'standard' | 'express' | 'pickup';
  paymentProvider?: 'paypal' | 'stripe' | 'onepay' | 'inquiry';
  customerEmail?: string;
  customerName?: string;
  address?: string;
  city?: string;
  postalCode?: string;
  acceptedPolicies?: boolean;
  marketingOptIn?: boolean;
}

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'Cache-Control': 'no-store',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });
}

export const POST: APIRoute = async ({ request, url }) => {
  try {
    const clientIp = getClientIp(request);
    const rl = checkRateLimit({
      key: `checkout:${clientIp}`,
      limit: 15,
      windowSeconds: 60,
    });
    if (!rl.allowed) {
      return rateLimitExceededResponse(rl.retryAfterSeconds);
    }

    const parsed = await readJsonBodyLimited<CheckoutPayload>(request, 65_536);
    if (!parsed.ok) {
      return json({ ok: false, error: parsed.error }, parsed.status);
    }
    const body = parsed.data;

    const requestedProvider = body.paymentProvider ?? 'paypal';
    if (
      requestedProvider !== 'paypal' &&
      requestedProvider !== 'stripe' &&
      requestedProvider !== 'onepay' &&
      requestedProvider !== 'inquiry'
    ) {
      return json({ ok: false, code: 'INVALID_PROVIDER', error: 'Unsupported payment provider.' }, 400);
    }

    const env = await getWorkerEnv();

    // Gate 1: Reject disabled payment gateways immediately BEFORE persisting any order
    if (requestedProvider === 'inquiry') {
      if (!isInquiryFallbackEnabled(env)) {
        return json(
          {
            ok: false,
            code: 'INQUIRY_DISABLED',
            error: 'Order invoice inquiry mode is currently disabled. Please use an active online payment method.',
          },
          503,
        );
      }
    } else if (!isGatewayEnabled(requestedProvider, env)) {
      return gatewayDisabledJsonResponse(requestedProvider);
    }

    // Validate cart items & contact fields strictly
    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length > 100) {
      return json({ ok: false, error: 'Too many cart line items.' }, 400);
    }
    const safeItems: ClientCartItem[] = rawItems
      .filter(
        (i): i is ClientCartItem =>
          Boolean(i) &&
          typeof i.variantId === 'string' &&
          i.variantId.trim().length > 0 &&
          typeof i.quantity === 'number' &&
          Number.isFinite(i.quantity) &&
          i.quantity > 0,
      )
      .map((i) => ({
        variantId: i.variantId.trim().slice(0, 80),
        quantity: Math.min(999, Math.floor(i.quantity)),
      }));

    if (safeItems.length === 0) {
      return json({ ok: false, error: 'Cart is empty.' }, 400);
    }

    const cleanEmail = (body.customerEmail ?? '').trim().toLowerCase();
    const cleanName = (body.customerName ?? '').trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanName.length < 2) {
      return json({ ok: false, error: 'Customer full name and valid email address are required.' }, 400);
    }

    if (body.acceptedPolicies === false) {
      return json(
        {
          ok: false,
          code: 'CONSENT_REQUIRED',
          error: 'Please review and accept our Privacy Policy and Terms of Service to continue.',
        },
        400,
      );
    }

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

    // Authoritative server-side USD calculation & inventory check from D1 (NEVER trust client prices)
    const calc = await calculateServerCart(repo, safeItems, {
      couponCode: body.couponCode ?? null,
      displayCurrency: market.currencyCode,
      countryIso2: market.iso2,
      shippingZonesOverride: settings.shippingZones,
      shippingMethod,
    });

    if (calc.lines.length === 0) {
      return json({ ok: false, error: 'No valid products found in cart.' }, 400);
    }

    const outOfStockLine = calc.lines.find((l) => !l.inStock);
    if (outOfStockLine) {
      return json(
        {
          ok: false,
          error: `Insufficient stock for ${outOfStockLine.title} (${outOfStockLine.sku}). Available: ${outOfStockLine.stockQuantity}.`,
        },
        409,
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
    const combinedOrderNote = [pickupNotePrefix, (body.orderNote ?? '').trim().slice(0, 500)]
      .filter(Boolean)
      .join(' ');

    const consentIso = new Date().toISOString();
    const marketingOptIn = body.marketingOptIn === true;

    const shippingAddressPayload = {
      address:
        (body.address ?? '').trim().slice(0, 240) ||
        (shippingMethod === 'pickup'
          ? 'Showroom Pickup — 497/4 Pham Van Chieu, Ward 13, Go Vap'
          : ''),
      city:
        (body.city ?? '').trim().slice(0, 120) ||
        (shippingMethod === 'pickup' ? 'Ho Chi Minh City' : ''),
      postalCode:
        (body.postalCode ?? '').trim().slice(0, 32) ||
        (shippingMethod === 'pickup' ? '700000' : ''),
      country: shippingMethod === 'pickup' ? 'Vietnam' : market.country,
    };

    const orderItemsInput = calc.lines.map((l) => ({
      variantId: l.variantId,
      sku: l.sku,
      titleSnapshot: l.title,
      variantSnapshot: l.optionLabel,
      quantity: l.quantity,
      unitPriceCents: l.unitPriceUsdCents,
    }));

    // Optional D1 OnePAY FX rate override
    let dbVndRate: number | null = null;
    if (requestedProvider === 'onepay' && env.DB) {
      try {
        const row = await env.DB
          .prepare("SELECT value_json FROM site_settings WHERE key = 'onepay_usd_to_vnd_rate'")
          .first<{ value_json: string }>();
        if (row?.value_json) {
          const v = Number(JSON.parse(row.value_json));
          if (Number.isFinite(v) && v >= 1000) dbVndRate = v;
        }
      } catch {
        /* fallback to env */
      }
    }

    // Flow A: Inquiry / Pro-Forma Invoice fallback (`pending_inquiry`) when online gateways are OFF
    if (requestedProvider === 'inquiry') {
      const inquiryOrder = await repo.createOrder({
        customerEmail: cleanEmail,
        customerName: cleanName.slice(0, 140),
        shippingAddress: shippingAddressPayload,
        shippingZone: calc.freeShippingProgress.zone.id,
        orderNote: combinedOrderNote,
        displayCurrency: market.currencyCode,
        subtotalCents: calc.subtotalUsdCents,
        shippingCents,
        discountCents: totalDiscountCents,
        totalCents: totalUsdCents,
        paymentProvider: 'inquiry',
        initialPaymentStatus: 'pending_inquiry',
        settlementCurrency: 'USD',
        settlementAmountMinor: totalUsdCents,
        settlementFxRate: 1,
        consentAcceptedAt: consentIso,
        marketingOptIn,
        items: orderItemsInput,
      });

      if (marketingOptIn) {
        await repo.addNewsletterSubscriber({ email: cleanEmail, source: 'footer' }).catch(() => {});
      }

      // Best-effort confirmation email to customer + BCC orders@phamilash.com (never blocks response)
      const emailResult = await sendOrderInquiryEmail(env, inquiryOrder, siteOrigin).catch(
        () => null,
      );

      return json({
        ok: true,
        mode: 'inquiry',
        provider: 'inquiry',
        orderNumber: inquiryOrder.orderNumber,
        order: inquiryOrder,
        emailDispatched: Boolean(emailResult?.sent),
      });
    }

    // Flow B: Hosted Online Payment Gateway (`paypal` | `stripe` | `onepay`)
    const provider: PaymentGatewayProvider = requestedProvider;
    const adapter = getPaymentGatewayAdapter(provider);
    const configured = adapter.isConfigured(env);
    const localSimAllowed = isLocalPaymentSimulatorAllowed(env, url.hostname);

    if (!configured && !localSimAllowed) {
      return json(
        {
          ok: false,
          code: 'GATEWAY_UNCONFIGURED',
          provider,
          error: `${provider.toUpperCase()} is enabled but gateway credentials are not yet configured.`,
        },
        503,
      );
    }

    const settlement =
      provider === 'onepay'
        ? computeOnePaySettlement(totalUsdCents, env, dbVndRate)
        : {
            settlementCurrency: 'USD' as const,
            settlementAmountMinor: totalUsdCents,
            exchangeRate: 1,
          };

    // Always persist PENDING order in D1 BEFORE redirecting to gateway
    const pendingOrder = await repo.createOrder({
      customerEmail: cleanEmail,
      customerName: cleanName.slice(0, 140),
      shippingAddress: shippingAddressPayload,
      shippingZone: calc.freeShippingProgress.zone.id,
      orderNote: combinedOrderNote,
      displayCurrency: market.currencyCode,
      subtotalCents: calc.subtotalUsdCents,
      shippingCents,
      discountCents: totalDiscountCents,
      totalCents: totalUsdCents,
      paymentProvider: provider,
      initialPaymentStatus: 'pending',
      settlementCurrency: settlement.settlementCurrency,
      settlementAmountMinor: settlement.settlementAmountMinor,
      settlementFxRate: settlement.exchangeRate,
      consentAcceptedAt: consentIso,
      marketingOptIn,
      items: orderItemsInput,
    });

    if (marketingOptIn) {
      await repo.addNewsletterSubscriber({ email: cleanEmail, source: 'footer' }).catch(() => {});
    }

    if (configured) {
      const session = await adapter.createHostedCheckout({
        env,
        order: pendingOrder,
        siteOrigin,
        clientIp,
        usdToVndRateOverride: dbVndRate,
      });

      await repo.attachPaymentIntent(pendingOrder.id, session.gatewayOrderRef);
      if (env.DB) {
        await env.DB
          .prepare('UPDATE orders SET gateway_order_ref = ? WHERE id = ?')
          .bind(session.gatewayOrderRef, pendingOrder.id)
          .run()
          .catch(() => {});
      }

      return json({
        ok: true,
        mode: 'redirect',
        provider,
        orderNumber: pendingOrder.orderNumber,
        redirectUrl: session.redirectUrl,
        settlementCurrency: session.settlementCurrency,
        settlementAmountMinor: session.settlementAmountMinor,
      });
    }

    // Strictly Local-Only Dev Simulator (ONLY reachable on localhost/127.0.0.1 with ALLOW_LOCAL_PAYMENT_SIMULATOR=true)
    const simIntentId = `sim_${provider}_${Date.now()}`;
    await repo.attachPaymentIntent(pendingOrder.id, simIntentId);

    return json({
      ok: true,
      mode: 'local_sandbox',
      provider,
      orderNumber: pendingOrder.orderNumber,
      redirectUrl: `/checkout/return?provider=${provider}&order=${encodeURIComponent(pendingOrder.orderNumber)}&sandbox_sim=1&token=${encodeURIComponent(simIntentId)}`,
      cancelUrl: `/checkout/cancel?provider=${provider}&order=${encodeURIComponent(pendingOrder.orderNumber)}`,
    });
  } catch (err) {
    return json(
      {
        ok: false,
        error: safeErrorMessage(err, 'Checkout initiation failed.'),
      },
      400,
    );
  }
};
