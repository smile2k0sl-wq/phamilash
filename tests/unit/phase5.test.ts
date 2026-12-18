import { describe, expect, it, vi } from 'vitest';
import {
  isHoneypotTriggered,
  verifyTurnstileToken,
} from '../../src/lib/security/turnstile';
import {
  buildSapoOrderBody,
  pushOrderToSapo,
} from '../../src/lib/sapo/client';
import {
  exportD1BackupSnapshot,
  getMaintenanceHealth,
} from '../../src/lib/maintenance/cleanup';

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

  it('builds structured Sapo order payload preserving SKU and USD pricing', () => {
    const body = buildSapoOrderBody(sampleOrder);
    expect(body.order.source_name).toBe('phami-lash-global');
    expect(body.order.financial_status).toBe('paid');
    expect(body.order.line_items[0].sku).toBe('PMX-9056-4D-C-005-10MM');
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
});
