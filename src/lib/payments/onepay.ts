import type { CloudflareWorkerEnv } from '../env';
import { buildSignedOnePayRedirectUrl } from './onepay-crypto';
import type {
  GatewayCheckoutSession,
  GatewayCreateCheckoutContext,
  GatewayPublicStatus,
  PaymentGatewayAdapter,
} from './types';

const DEFAULT_ONEPAY_USD_TO_VND_RATE = 25400;

export function isOnePayEnabled(env: CloudflareWorkerEnv): boolean {
  return (env.ONEPAY_ENABLED ?? 'false').trim().toLowerCase() === 'true';
}

export function isOnePayConfigured(env: CloudflareWorkerEnv): boolean {
  return Boolean(
    env.ONEPAY_BASE_URL?.trim() &&
      env.ONEPAY_MERCHANT_ID?.trim() &&
      env.ONEPAY_ACCESS_CODE?.trim() &&
      env.ONEPAY_HASH_SECRET?.trim(),
  );
}

export function resolveOnePaySettlementCurrency(
  env: CloudflareWorkerEnv,
): 'USD' | 'VND' {
  return (env.ONEPAY_SETTLEMENT_CURRENCY ?? 'USD').trim().toUpperCase() === 'VND'
    ? 'VND'
    : 'USD';
}

export function resolveOnePayUsdToVndRate(
  env: CloudflareWorkerEnv,
  dbOverride?: number | null,
): number {
  if (typeof dbOverride === 'number' && Number.isFinite(dbOverride) && dbOverride >= 1000) {
    return Math.round(dbOverride);
  }
  const parsed = Number(env.ONEPAY_USD_TO_VND_RATE ?? '');
  if (Number.isFinite(parsed) && parsed >= 1000) {
    return Math.round(parsed);
  }
  return DEFAULT_ONEPAY_USD_TO_VND_RATE;
}

/**
 * Authoritatively converts an order's USD total (cents) into OnePAY's configured
 * settlement currency (`USD` cents or `VND` dong) using server-side exchange rate.
 */
export function computeOnePaySettlement(
  totalUsdCents: number,
  env: CloudflareWorkerEnv,
  dbOverrideRate?: number | null,
): {
  settlementCurrency: 'USD' | 'VND';
  settlementAmountMinor: number;
  exchangeRate: number;
} {
  const settlementCurrency = resolveOnePaySettlementCurrency(env);
  if (settlementCurrency === 'VND') {
    const rate = resolveOnePayUsdToVndRate(env, dbOverrideRate);
    // Round to nearest 1,000 VND for clean local settlement display
    const rawVnd = (Math.max(0, totalUsdCents) / 100) * rate;
    const vndRounded = Math.max(1000, Math.round(rawVnd / 1000) * 1000);
    return {
      settlementCurrency: 'VND',
      settlementAmountMinor: vndRounded,
      exchangeRate: rate,
    };
  }

  return {
    settlementCurrency: 'USD',
    settlementAmountMinor: Math.max(0, Math.round(totalUsdCents)),
    exchangeRate: 1,
  };
}

export const onePayGatewayAdapter: PaymentGatewayAdapter = {
  provider: 'onepay',

  isEnabled(env: CloudflareWorkerEnv): boolean {
    return isOnePayEnabled(env);
  },

  isConfigured(env: CloudflareWorkerEnv): boolean {
    return isOnePayConfigured(env);
  },

  getPublicStatus(
    env: CloudflareWorkerEnv,
    opts?: { usdToVndRateOverride?: number | null },
  ): GatewayPublicStatus {
    const enabled = isOnePayEnabled(env);
    const configured = isOnePayConfigured(env);
    const settlementCurrency = resolveOnePaySettlementCurrency(env);
    const rate = resolveOnePayUsdToVndRate(env, opts?.usdToVndRateOverride);

    let mode: GatewayPublicStatus['mode'] = 'disabled';
    if (enabled) {
      if (!configured) {
        mode = 'unconfigured';
      } else {
        mode =
          (env.ONEPAY_ENV ?? 'sandbox').trim().toLowerCase() === 'live'
            ? 'live'
            : 'sandbox';
      }
    }

    return {
      provider: 'onepay',
      enabled,
      configured,
      ready: enabled && configured,
      mode,
      settlementCurrency,
      usdToVndRate: settlementCurrency === 'VND' ? rate : undefined,
      guestCardSupported: true,
    };
  },

  async createHostedCheckout(
    ctx: GatewayCreateCheckoutContext,
  ): Promise<GatewayCheckoutSession> {
    if (!isOnePayEnabled(ctx.env)) {
      throw new Error('GATEWAY_DISABLED: OnePAY is currently disabled.');
    }
    if (!isOnePayConfigured(ctx.env)) {
      throw new Error('GATEWAY_UNCONFIGURED: OnePAY credentials are not configured.');
    }

    const settlement = computeOnePaySettlement(
      ctx.order.totalCents,
      ctx.env,
      ctx.usdToVndRateOverride,
    );

    const returnUrlBase =
      ctx.env.ONEPAY_RETURN_URL?.trim() ||
      `${ctx.siteOrigin.replace(/\/+$/, '')}/checkout/onepay/return`;
    const returnUrl = `${returnUrlBase}?order=${encodeURIComponent(ctx.order.orderNumber)}`;
    const ipnUrl =
      ctx.env.ONEPAY_IPN_URL?.trim() ||
      `${ctx.siteOrigin.replace(/\/+$/, '')}/api/webhooks/onepay`;

    const redirectUrl = await buildSignedOnePayRedirectUrl(
      ctx.env.ONEPAY_BASE_URL!.trim(),
      ctx.env.ONEPAY_HASH_SECRET!.trim(),
      {
        merchantId: ctx.env.ONEPAY_MERCHANT_ID!.trim(),
        accessCode: ctx.env.ONEPAY_ACCESS_CODE!.trim(),
        orderRef: ctx.order.orderNumber,
        amountMinor: settlement.settlementAmountMinor,
        currency: settlement.settlementCurrency,
        returnUrl,
        ipnUrl,
        clientIp: ctx.clientIp,
        locale: 'en',
      },
    );

    return {
      provider: 'onepay',
      gatewayOrderRef: ctx.order.orderNumber,
      redirectUrl,
      settlementCurrency: settlement.settlementCurrency,
      settlementAmountMinor: settlement.settlementAmountMinor,
      settlementFxRate: settlement.exchangeRate,
    };
  },
};
