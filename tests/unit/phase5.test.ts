import { describe, expect, it, vi } from 'vitest';
import {
  isHoneypotTriggered,
  verifyTurnstileToken,
} from '../../src/lib/security/turnstile';
import {
  adjustSapoInventoryForOrder,
  buildSapoOrderBody,
  pushOrderToSapo,
} from '../../src/lib/sapo/client';
import {
  exportD1BackupSnapshot,
  getMaintenanceHealth,
} from '../../src/lib/maintenance/cleanup';
import {
  createAdminSessionToken,
  parseCookieHeader,
  verifyAdminPasscode,
  verifyAdminSessionToken,
} from '../../src/lib/security/admin-auth';
import { calculateLashCashSummary } from '../../src/lib/utils/loyalty';
import { renderBlogMarkdownToHtml } from '../../src/lib/blog/articles';
import { buildFaqPageJsonLd } from '../../src/lib/seo/jsonld';
import { isExportSafeSapoProduct } from '../../src/lib/sapo/catalog-sync';
import { buildTrackOrderUrl, generateQrSvgMarkup } from '../../src/lib/utils/qr';
import { generateProductSeoCopy } from '../../src/lib/ai/studio-assistant';

describe('Phase 5 Security — Turnstile & Honeypot', () => {
  it('triggers honeypot when hidden website field is filled by bots', () => {
    expect(isHoneypotTriggered({ website: 'https://spam.example' })).toBe(true);
    expect(isHoneypotTriggered({ hp_field: 'bot' })).toBe(true);
    expect(isHoneypotTriggered({ website: '   ' })).toBe(false);
    expect(isHoneypotTriggered({})).toBe(false);
  });

  it('bypasses Turnstile safely when TURNSTILE_SECRET_KEY is unset', async () => {
    const res = await verifyTurnstileToken({
      token: '',
      secretKey: '',
    });
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('bypass-unconfigured');
  });

  it('rejects missing token when TURNSTILE_SECRET_KEY is configured', async () => {
    const res = await verifyTurnstileToken({
      token: '',
      secretKey: 'test-secret-key',
    });
    expect(res.ok).toBe(false);
    expect(res.mode).toBe('rejected');
  });

  it('verifies valid Turnstile token against Cloudflare siteverify', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ success: true }), { status: 200 }),
    );
    const res = await verifyTurnstileToken({
      token: 'valid-token-123',
      remoteIp: '203.0.113.10',
      secretKey: 'test-secret-key',
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(true);
    expect(res.mode).toBe('verified');
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

describe('Phase 5 Sapo Adapter', () => {
  const sampleOrder = {
    orderNumber: 'PHM-2026-9901',
    customerEmail: 'studio@example.com',
    customerName: 'Hannah Miller',
    shippingAddress: '1200 Congress Ave, Austin TX',
    currency: 'USD' as const,
    totalUsd: 84.5,
    note: 'Leave at reception',
    lines: [
      {
        sku: 'PMX-9056-4D-C-005-10MM',
        title: '4D Premade Volume Lash Fans',
        variantTitle: '4D · C Curl · 10mm',
        quantity: 6,
        unitPriceUsd: 4.0,
      },
    ],
  };

  it('builds structured Sapo order payload preserving SKU, numeric variant_id, and sapoSku priority', () => {
    const body = buildSapoOrderBody({
      ...sampleOrder,
      lines: [
        {
          ...sampleOrder.lines[0],
          sapoVariantId: '235154650',
          sapoSku: 'PVN-4D-C-10MM',
        },
      ],
    });
    expect(body.order.source_name).toBe('phami-lash-global');
    expect(body.order.financial_status).toBe('paid');
    expect(body.order.line_items[0].sku).toBe('PVN-4D-C-10MM');
    expect((body.order.line_items[0] as { variant_id?: number }).variant_id).toBe(235154650);
    expect(body.order.line_items[0].price).toBe('4.00');
  });

  it('skips safely when Sapo credentials are not configured', async () => {
    const res = await pushOrderToSapo(sampleOrder, {
      config: { storeDomain: '', apiKey: '', apiSecret: '' },
    });
    expect(res.ok).toBe(true);
    expect(res.skipped).toBe(true);
  });

  it('pushes order to Sapo API when credentials are configured', async () => {
    const mockFetch = vi.fn(async () =>
      new Response(JSON.stringify({ order: { id: 882211 } }), { status: 201 }),
    );
    const res = await pushOrderToSapo(sampleOrder, {
      config: {
        storeDomain: 'phamilash.mysapo.net',
        apiKey: 'key123',
        apiSecret: 'sec456',
      },
      fetchImpl: mockFetch as unknown as typeof fetch,
    });
    expect(res.ok).toBe(true);
    expect(res.skipped).toBeUndefined();
    expect(res.sapoOrderId).toBe('882211');
  });

  it('deducts Sapo variant inventory WITHOUT creating any order (2-way inventory-only sync)', async () => {
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const mockFetch = vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, method: init?.method ?? 'GET', body: init?.body as string | undefined });
      if ((init?.method ?? 'GET') === 'GET') {
        return new Response(
          JSON.stringify({
            variant: { id: 235154650, inventory_quantity: 50, inventory_management: 'bizweb' },
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ variant: { id: 235154650, inventory_quantity: 44 } }), {
        status: 200,
      });
    });

    const res = await adjustSapoInventoryForOrder(
      [{ sku: 'PMX-1', sapoVariantId: '235154650', sapoSku: 'PVN-4D', quantity: 6 }],
      'deduct',
      {
        config: {
          storeDomain: 'longmisaigon.mysapo.net',
          apiKey: 'key123',
          apiSecret: 'sec456',
        },
        fetchImpl: mockFetch as unknown as typeof fetch,
      },
    );

    expect(res.ok).toBe(true);
    expect(res.adjusted).toBe(1);
    expect(res.details[0]?.previousQty).toBe(50);
    expect(res.details[0]?.newQty).toBe(44);
    expect(calls.some((c) => c.url.includes('/orders.json'))).toBe(false);
    expect(calls[1]?.method).toBe('PUT');
    expect(calls[1]?.url).toContain('/admin/variants/235154650.json');
    expect(JSON.parse(calls[1]?.body ?? '{}')).toEqual({
      variant: { id: 235154650, inventory_quantity: 44, inventory_management: 'bizweb' },
    });
  });
});

describe('Phase 6 System Health, Go-Live Readiness & D1 Backup', () => {
  it('returns safe maintenance health & readiness flags in mock/local mode', async () => {
    const health = await getMaintenanceHealth();
    expect(health.storageMode).toBe('mock');
    expect(health.integrations.paypalMode).toBe('sandbox');
    expect(typeof health.integrations.customDomainConfigured).toBe('boolean');
    expect(typeof health.integrations.metaCapiConfigured).toBe('boolean');
    expect(typeof health.integrations.tiktokApiConfigured).toBe('boolean');
  });

  it('exports portable JSON backup structure containing all core tables', async () => {
    const snapshot = await exportD1BackupSnapshot();
    expect(snapshot.storageMode).toBe('mock');
    expect(Object.keys(snapshot.tables)).toEqual(
      expect.arrayContaining([
        'categories',
        'products',
        'product_variants',
        'orders',
        'order_items',
        'coupons',
        'reviews',
        'site_settings',
      ]),
    );
  });

  it('verifies admin passcode and HMAC-SHA256 session cookies safely', async () => {
    const passcode = 'PhamiLash-Secret-2026!';
    expect(await verifyAdminPasscode(passcode, passcode)).toBe(true);
    expect(await verifyAdminPasscode('wrong-pass', passcode)).toBe(false);

    const token = await createAdminSessionToken(passcode, 60_000);
    expect(await verifyAdminSessionToken(token, passcode)).toBe(true);
    expect(await verifyAdminSessionToken(token, 'other-passcode')).toBe(false);
    expect(await verifyAdminSessionToken(`${Date.now() - 1000}.deadbeef`, passcode)).toBe(false);

    expect(
      parseCookieHeader(`foo=1; __phamilash_admin_session=${token}; bar=2`, '__phamilash_admin_session'),
    ).toBe(token);
  });

  it('computes Lash Cash loyalty points and salon tiers from paid orders only', () => {
    const summary = calculateLashCashSummary([
      { paymentStatus: 'paid', totalCents: 12500 }, // $125 -> 1,250 pts
      { paymentStatus: 'pending', totalCents: 99900 }, // ignored
      { paymentStatus: 'refunded', totalCents: 5000 }, // ignored
    ]);
    expect(summary.paidOrderCount).toBe(1);
    expect(summary.points).toBe(1250);
    expect(summary.tier).toBe('Pro Artist');
    expect(summary.nextTier).toBe('Master Salon VIP');
    expect(summary.redeemableUsdCents).toBe(1200);
  });

  it('renders blog Markdown safely and builds valid FAQPage JSON-LD for GEO', () => {
    const html = renderBlogMarkdownToHtml('## Lash Mapping\n\nUse **0.05mm** fans <script>alert(1)</script>');
    expect(html).toContain('<h2>Lash Mapping</h2>');
    expect(html).toContain('<strong>0.05mm</strong>');
    expect(html).not.toContain('<script>');

    const faqSchema = buildFaqPageJsonLd([
      { question: 'Do premade fans damage lashes?', answer: 'No, when matched to natural lash weight.' },
    ]) as { '@type'?: string; mainEntity?: unknown[] } | null;
    expect(faqSchema?.['@type']).toBe('FAQPage');
    expect(faqSchema?.mainEntity).toHaveLength(1);
  });

  it('filters Sapo incoming products with export-safe allowlist/denylist rules', () => {
    expect(isExportSafeSapoProduct('Mi fan Volume 6D 0.05mm cong D').safe).toBe(true);
    expect(isExportSafeSapoProduct('Nhíp gắp mi Volume mũi L').safe).toBe(true);
    expect(isExportSafeSapoProduct('Keo nối mi siêu bền 5ml').safe).toBe(false);
    expect(isExportSafeSapoProduct('Đèn UV nối mi dùng pin sạc').safe).toBe(false);
  });

  it('generates real scannable SVG QR markup pointing to track-order URL', async () => {
    const url = buildTrackOrderUrl('https://phamilash.com', 'PHM-2026-3996', 'artist@example.com');
    expect(url).toBe('https://phamilash.com/pages/track-order?order=PHM-2026-3996&email=artist%40example.com');
    const svg = await generateQrSvgMarkup(url);
    expect(svg).toContain('<svg');
    expect(svg).toContain('</svg>');
  });

  it('generates structured English SEO/GEO product copy via AI studio assistant', async () => {
    const res = await generateProductSeoCopy({
      title: 'Mi fan 6D 0.05mm cong D',
      categoryName: 'Premade Volume Fans',
    });
    expect(res.title.length).toBeGreaterThan(5);
    expect(res.seoTitle.length).toBeGreaterThan(10);
    expect(res.seoDescription.length).toBeGreaterThan(20);
  });
});
