/// <reference types="@cloudflare/workers-types" />

export interface CloudflareWorkerEnv {
  DATA_SOURCE?: string;
  SITE_NAME?: string;
  PUBLIC_SITE_URL?: string;
  DB?: D1Database;
  SESSION?: KVNamespace;
  MEDIA_BUCKET?: R2Bucket;
  AI?: { run: (model: string, input: Record<string, unknown>) => Promise<unknown> };
  // Payment Feature Flags (ALL real payment gateways default to false in production!)
  PAYPAL_ENABLED?: string;
  STRIPE_ENABLED?: string;
  ONEPAY_ENABLED?: string;
  CHECKOUT_INQUIRY_FALLBACK?: string;
  ALLOW_LOCAL_PAYMENT_SIMULATOR?: string;
  // Phase 3 Payment & Email secrets (local via .dev.vars, prod via `wrangler secret put`)
  PAYPAL_CLIENT_ID?: string;
  PAYPAL_CLIENT_SECRET?: string;
  PAYPAL_WEBHOOK_ID?: string;
  PAYPAL_ENV?: string;
  STRIPE_SECRET_KEY?: string;
  STRIPE_WEBHOOK_SECRET?: string;
  // OnePAY Gateway (skeleton disabled by default until sandbox/live contract & docs)
  ONEPAY_ENV?: string;
  ONEPAY_BASE_URL?: string;
  ONEPAY_MERCHANT_ID?: string;
  ONEPAY_ACCESS_CODE?: string;
  ONEPAY_HASH_SECRET?: string;
  ONEPAY_RETURN_URL?: string;
  ONEPAY_IPN_URL?: string;
  ONEPAY_SETTLEMENT_CURRENCY?: string;
  ONEPAY_USD_TO_VND_RATE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
  // Phase 4 Tracking (all optional; tracking is a safe no-op when unset)
  PUBLIC_GTM_ID?: string;
  PUBLIC_GA4_ID?: string;
  PUBLIC_META_PIXEL_ID?: string;
  PUBLIC_TIKTOK_PIXEL_ID?: string;
  META_CAPI_ACCESS_TOKEN?: string;
  META_TEST_EVENT_CODE?: string;
  TIKTOK_EVENTS_ACCESS_TOKEN?: string;
  TIKTOK_TEST_EVENT_CODE?: string;
  // Phase 5 Security (Cloudflare Turnstile) & Optional Sapo Sync
  PUBLIC_TURNSTILE_SITE_KEY?: string;
  TURNSTILE_SECRET_KEY?: string;
  SAPO_STORE_DOMAIN?: string;
  SAPO_API_KEY?: string;
  SAPO_API_SECRET?: string;
  SAPO_WEBHOOK_SECRET?: string;
  // Admin passcode login fallback & scheduled-job secret
  ADMIN_ACCESS_PASSCODE?: string;
  CRON_SECRET?: string;
  // Optional Google Gemini API key for AI Studio Assistant (falls back to Cloudflare Workers AI / smart templates)
  GEMINI_API_KEY?: string;
}

type EnvLike = Record<string, string | undefined>;

/** Resolves optional Phase 4 & Phase 5 vars from Worker env first, then process.env. */
function readOptionalPhaseEnv(cfEnv: EnvLike, pEnv: EnvLike) {
  const pick = (key: string) => cfEnv[key] ?? pEnv[key];
  return {
    PUBLIC_GTM_ID: pick('PUBLIC_GTM_ID'),
    PUBLIC_GA4_ID: pick('PUBLIC_GA4_ID'),
    PUBLIC_META_PIXEL_ID: pick('PUBLIC_META_PIXEL_ID'),
    PUBLIC_TIKTOK_PIXEL_ID: pick('PUBLIC_TIKTOK_PIXEL_ID'),
    META_CAPI_ACCESS_TOKEN: pick('META_CAPI_ACCESS_TOKEN'),
    META_TEST_EVENT_CODE: pick('META_TEST_EVENT_CODE'),
    TIKTOK_EVENTS_ACCESS_TOKEN: pick('TIKTOK_EVENTS_ACCESS_TOKEN'),
    TIKTOK_TEST_EVENT_CODE: pick('TIKTOK_TEST_EVENT_CODE'),
    PUBLIC_TURNSTILE_SITE_KEY: pick('PUBLIC_TURNSTILE_SITE_KEY'),
    TURNSTILE_SECRET_KEY: pick('TURNSTILE_SECRET_KEY'),
    SAPO_STORE_DOMAIN: pick('SAPO_STORE_DOMAIN'),
    SAPO_API_KEY: pick('SAPO_API_KEY'),
    SAPO_API_SECRET: pick('SAPO_API_SECRET'),
    SAPO_WEBHOOK_SECRET: pick('SAPO_WEBHOOK_SECRET'),
    PAYPAL_ENABLED: pick('PAYPAL_ENABLED'),
    STRIPE_ENABLED: pick('STRIPE_ENABLED'),
    ONEPAY_ENABLED: pick('ONEPAY_ENABLED'),
    CHECKOUT_INQUIRY_FALLBACK: pick('CHECKOUT_INQUIRY_FALLBACK'),
    ALLOW_LOCAL_PAYMENT_SIMULATOR: pick('ALLOW_LOCAL_PAYMENT_SIMULATOR'),
    ONEPAY_ENV: pick('ONEPAY_ENV'),
    ONEPAY_BASE_URL: pick('ONEPAY_BASE_URL'),
    ONEPAY_MERCHANT_ID: pick('ONEPAY_MERCHANT_ID'),
    ONEPAY_ACCESS_CODE: pick('ONEPAY_ACCESS_CODE'),
    ONEPAY_HASH_SECRET: pick('ONEPAY_HASH_SECRET'),
    ONEPAY_RETURN_URL: pick('ONEPAY_RETURN_URL'),
    ONEPAY_IPN_URL: pick('ONEPAY_IPN_URL'),
    ONEPAY_SETTLEMENT_CURRENCY: pick('ONEPAY_SETTLEMENT_CURRENCY'),
    ONEPAY_USD_TO_VND_RATE: pick('ONEPAY_USD_TO_VND_RATE'),
    ADMIN_ACCESS_PASSCODE: pick('ADMIN_ACCESS_PASSCODE'),
    CRON_SECRET: pick('CRON_SECRET'),
    GEMINI_API_KEY: pick('GEMINI_API_KEY'),
  };
}

/**
 * Safely resolves Cloudflare Worker bindings (DB, MEDIA_BUCKET, vars & secrets)
 * in both Cloudflare Workers / Miniflare dev and Node unit-test environments.
 */
export async function getWorkerEnv(): Promise<CloudflareWorkerEnv> {
  try {
    const mod = await import('cloudflare:workers');
    const cfEnv = (mod.env ?? {}) as CloudflareWorkerEnv;
    // Also merge process.env fallbacks during local dev if .dev.vars isn't used
    if (typeof process !== 'undefined' && process.env) {
      return {
        ...cfEnv,
        ...readOptionalPhaseEnv(cfEnv as unknown as EnvLike, process.env),
        PAYPAL_CLIENT_ID: cfEnv.PAYPAL_CLIENT_ID ?? process.env.PAYPAL_CLIENT_ID,
        PAYPAL_CLIENT_SECRET:
          cfEnv.PAYPAL_CLIENT_SECRET ?? process.env.PAYPAL_CLIENT_SECRET,
        PAYPAL_WEBHOOK_ID:
          cfEnv.PAYPAL_WEBHOOK_ID ?? process.env.PAYPAL_WEBHOOK_ID,
        PAYPAL_ENV: cfEnv.PAYPAL_ENV ?? process.env.PAYPAL_ENV ?? 'sandbox',
        STRIPE_SECRET_KEY:
          cfEnv.STRIPE_SECRET_KEY ?? process.env.STRIPE_SECRET_KEY,
        STRIPE_WEBHOOK_SECRET:
          cfEnv.STRIPE_WEBHOOK_SECRET ?? process.env.STRIPE_WEBHOOK_SECRET,
        RESEND_API_KEY: cfEnv.RESEND_API_KEY ?? process.env.RESEND_API_KEY,
        RESEND_FROM_EMAIL:
          cfEnv.RESEND_FROM_EMAIL ??
          process.env.RESEND_FROM_EMAIL ??
          'Phami Lash Orders <orders@phamilash.com>',
      };
    }
    return cfEnv;
  } catch {
    const pEnv = typeof process !== 'undefined' ? process.env : {};
    return {
      DATA_SOURCE: pEnv.DATA_SOURCE ?? 'mock',
      SITE_NAME: 'Phami Lash',
      PUBLIC_SITE_URL: pEnv.PUBLIC_SITE_URL ?? 'http://127.0.0.1:4321',
      PAYPAL_CLIENT_ID: pEnv.PAYPAL_CLIENT_ID,
      PAYPAL_CLIENT_SECRET: pEnv.PAYPAL_CLIENT_SECRET,
      PAYPAL_WEBHOOK_ID: pEnv.PAYPAL_WEBHOOK_ID,
      PAYPAL_ENV: pEnv.PAYPAL_ENV ?? 'sandbox',
      STRIPE_SECRET_KEY: pEnv.STRIPE_SECRET_KEY,
      STRIPE_WEBHOOK_SECRET: pEnv.STRIPE_WEBHOOK_SECRET,
      RESEND_API_KEY: pEnv.RESEND_API_KEY,
      RESEND_FROM_EMAIL:
        pEnv.RESEND_FROM_EMAIL ?? 'Phami Lash Orders <orders@phamilash.com>',
      ...readOptionalPhaseEnv({}, pEnv),
    };
  }
}
