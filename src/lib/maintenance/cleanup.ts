/// <reference types="@cloudflare/workers-types" />
import { getWorkerEnv } from '../env';

export interface MaintenanceHealthReport {
  storageMode: 'd1' | 'mock';
  counts: {
    products: number;
    variants: number;
    orders: number;
    stalePendingOrders: number;
    reviews: number;
    newsletterSubscribers: number;
    backInStockSubscriptions: number;
  };
  integrations: {
    turnstileConfigured: boolean;
    sapoConfigured: boolean;
    resendConfigured: boolean;
    paypalEnabled: boolean;
    paypalConfigured: boolean;
    paypalMode: 'live' | 'sandbox';
    stripeEnabled: boolean;
    stripeConfigured: boolean;
    onepayEnabled: boolean;
    onepayConfigured: boolean;
    onepaySettlementCurrency: 'USD' | 'VND';
    inquiryFallbackEnabled: boolean;
    gtmConfigured: boolean;
    ga4Configured: boolean;
    metaCapiConfigured: boolean;
    tiktokApiConfigured: boolean;
    customDomainConfigured: boolean;
    adminPasscodeConfigured: boolean;
    cronSecretConfigured: boolean;
    siteUrl: string;
  };
}

export interface D1BackupSnapshot {
  exportedAt: string;
  storageMode: 'd1' | 'mock';
  tables: Record<string, unknown[]>;
}

export interface MaintenanceCleanupResult {
  ok: boolean;
  prunedPendingOrders: number;
  prunedStaleInquiries: number;
  prunedBackInStock: number;
  prunedWebhookEvents: number;
  ranAt: string;
}

export async function getMaintenanceHealth(): Promise<MaintenanceHealthReport> {
  const env = await getWorkerEnv();
  const siteUrl = env.PUBLIC_SITE_URL?.trim() || 'https://phamilash-global.phamilash-global.workers.dev';
  const customDomainConfigured =
    /^https:\/\//i.test(siteUrl) &&
    !siteUrl.includes('workers.dev') &&
    !siteUrl.includes('127.0.0.1') &&
    !siteUrl.includes('localhost');

  const secretEnv = env as unknown as { ADMIN_ACCESS_PASSCODE?: string; CRON_SECRET?: string };
  const integrations = {
    turnstileConfigured: Boolean(env.TURNSTILE_SECRET_KEY?.trim()),
    sapoConfigured: Boolean(env.SAPO_STORE_DOMAIN?.trim() && env.SAPO_API_KEY?.trim()),
    resendConfigured: Boolean(env.RESEND_API_KEY?.trim()),
    paypalEnabled: (env.PAYPAL_ENABLED ?? 'false').trim().toLowerCase() === 'true',
    paypalConfigured: Boolean(env.PAYPAL_CLIENT_ID?.trim() && env.PAYPAL_CLIENT_SECRET?.trim()),
    paypalMode: (env.PAYPAL_ENV?.toLowerCase() === 'live' ? 'live' : 'sandbox') as 'live' | 'sandbox',
    stripeEnabled: (env.STRIPE_ENABLED ?? 'false').trim().toLowerCase() === 'true',
    stripeConfigured: Boolean(env.STRIPE_SECRET_KEY?.trim()),
    onepayEnabled: (env.ONEPAY_ENABLED ?? 'false').trim().toLowerCase() === 'true',
    onepayConfigured: Boolean(
      env.ONEPAY_BASE_URL?.trim() &&
        env.ONEPAY_MERCHANT_ID?.trim() &&
        env.ONEPAY_ACCESS_CODE?.trim() &&
        env.ONEPAY_HASH_SECRET?.trim(),
    ),
    onepaySettlementCurrency:
      ((env.ONEPAY_SETTLEMENT_CURRENCY ?? 'USD').trim().toUpperCase() === 'VND'
        ? 'VND'
        : 'USD') as 'USD' | 'VND',
    inquiryFallbackEnabled:
      env.CHECKOUT_INQUIRY_FALLBACK === undefined ||
      env.CHECKOUT_INQUIRY_FALLBACK === '' ||
      env.CHECKOUT_INQUIRY_FALLBACK.trim().toLowerCase() === 'true',
    gtmConfigured: Boolean(env.PUBLIC_GTM_ID?.trim()),
    ga4Configured: Boolean(env.PUBLIC_GA4_ID?.trim()),
    metaCapiConfigured: Boolean(
      env.PUBLIC_META_PIXEL_ID?.trim() && env.META_CAPI_ACCESS_TOKEN?.trim(),
    ),
    tiktokApiConfigured: Boolean(
      env.PUBLIC_TIKTOK_PIXEL_ID?.trim() && env.TIKTOK_EVENTS_ACCESS_TOKEN?.trim(),
    ),
    customDomainConfigured,
    adminPasscodeConfigured: Boolean(secretEnv.ADMIN_ACCESS_PASSCODE?.trim()),
    cronSecretConfigured: Boolean(secretEnv.CRON_SECRET?.trim()),
    siteUrl,
  };

  if (!env.DB) {
    return {
      storageMode: 'mock',
      counts: {
        products: 0,
        variants: 0,
        orders: 0,
        stalePendingOrders: 0,
        reviews: 0,
        newsletterSubscribers: 0,
        backInStockSubscriptions: 0,
      },
      integrations,
    };
  }

  const cutoffIso = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const countQuery = async (sql: string, bind?: string) => {
    const stmt = bind ? env.DB!.prepare(sql).bind(bind) : env.DB!.prepare(sql);
    const row = await stmt.first<{ cnt: number }>();
    return Number(row?.cnt ?? 0);
  };

  const [
    products,
    variants,
    orders,
    stalePendingOrders,
    reviews,
    newsletterSubscribers,
    backInStockSubscriptions,
  ] = await Promise.all([
    countQuery('SELECT COUNT(*) AS cnt FROM products'),
    countQuery('SELECT COUNT(*) AS cnt FROM product_variants'),
    countQuery('SELECT COUNT(*) AS cnt FROM orders'),
    countQuery(
      "SELECT COUNT(*) AS cnt FROM orders WHERE payment_status = 'pending' AND created_at < ?",
      cutoffIso,
    ),
    countQuery('SELECT COUNT(*) AS cnt FROM reviews'),
    countQuery('SELECT COUNT(*) AS cnt FROM newsletter_subscribers'),
    countQuery('SELECT COUNT(*) AS cnt FROM back_in_stock_subscriptions'),
  ]);

  return {
    storageMode: 'd1',
    counts: {
      products,
      variants,
      orders,
      stalePendingOrders,
      reviews,
      newsletterSubscribers,
      backInStockSubscriptions,
    },
    integrations,
  };
}

/**
 * Safely prunes stale unpaid pending orders (>30 days) and notified restock rows (>90 days)
 * to keep Cloudflare D1 Free Tier well under 5 GB indefinitely.
 */
export async function runD1MaintenanceCleanup(): Promise<MaintenanceCleanupResult> {
  const env = await getWorkerEnv();
  const ranAt = new Date().toISOString();

  if (!env.DB) {
    return {
      ok: true,
      prunedPendingOrders: 0,
      prunedStaleInquiries: 0,
      prunedBackInStock: 0,
      prunedWebhookEvents: 0,
      ranAt,
    };
  }

  const pendingCutoff = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const inquiryCutoff = new Date(Date.now() - 45 * 24 * 3600 * 1000).toISOString();
  const notifiedCutoff = new Date(Date.now() - 90 * 24 * 3600 * 1000).toISOString();

  await env.DB.prepare(
    "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE payment_status = 'pending' AND created_at < ?)",
  )
    .bind(pendingCutoff)
    .run();

  const orderRes = await env.DB.prepare(
    "DELETE FROM orders WHERE payment_status = 'pending' AND created_at < ?",
  )
    .bind(pendingCutoff)
    .run();

  // Prune stale unanswered checkout inquiries older than 45 days (data minimization)
  await env.DB.prepare(
    "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE payment_status = 'pending_inquiry' AND created_at < ?)",
  )
    .bind(inquiryCutoff)
    .run();

  const inquiryRes = await env.DB.prepare(
    "DELETE FROM orders WHERE payment_status = 'pending_inquiry' AND created_at < ?",
  )
    .bind(inquiryCutoff)
    .run();

  const notifyRes = await env.DB.prepare(
    'DELETE FROM back_in_stock_subscriptions WHERE notified_at IS NOT NULL AND notified_at < ?',
  )
    .bind(notifiedCutoff)
    .run();

  let prunedWebhookEvents = 0;
  try {
    const whRes = await env.DB.prepare(
      'DELETE FROM payment_webhook_events WHERE created_at < ?',
    )
      .bind(notifiedCutoff)
      .run();
    prunedWebhookEvents = Number(whRes.meta?.changes ?? 0);
  } catch {
    /* table may not exist before migration 0002 */
  }

  return {
    ok: true,
    prunedPendingOrders: Number(orderRes.meta?.changes ?? 0),
    prunedStaleInquiries: Number(inquiryRes.meta?.changes ?? 0),
    prunedBackInStock: Number(notifyRes.meta?.changes ?? 0),
    prunedWebhookEvents,
    ranAt,
  };
}

/**
 * Exports a portable JSON backup snapshot of core D1 tables for 1-click admin archiving.
 */
export async function exportD1BackupSnapshot(): Promise<D1BackupSnapshot> {
  const env = await getWorkerEnv();
  const exportedAt = new Date().toISOString();

  if (!env.DB) {
    return {
      exportedAt,
      storageMode: 'mock',
      tables: {
        categories: [],
        products: [],
        product_variants: [],
        orders: [],
        order_items: [],
        coupons: [],
        reviews: [],
        site_settings: [],
      },
    };
  }

  const readTable = async (sql: string) => {
    const res = await env.DB!.prepare(sql).all();
    return res.results ?? [];
  };

  const [
    categories,
    products,
    product_variants,
    orders,
    order_items,
    coupons,
    reviews,
    site_settings,
  ] = await Promise.all([
    readTable('SELECT * FROM categories'),
    readTable('SELECT * FROM products'),
    readTable('SELECT * FROM product_variants'),
    readTable('SELECT * FROM orders'),
    readTable('SELECT * FROM order_items'),
    readTable('SELECT * FROM coupons'),
    readTable('SELECT * FROM reviews'),
    readTable('SELECT * FROM site_settings'),
  ]);

  return {
    exportedAt,
    storageMode: 'd1',
    tables: {
      categories,
      products,
      product_variants,
      orders,
      order_items,
      coupons,
      reviews,
      site_settings,
    },
  };
}
