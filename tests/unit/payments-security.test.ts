import { describe, expect, it } from 'vitest';
import {
  buildPaymentsConfigSnapshot,
  buildPayPalJsSdkUrl,
  computeOnePayHmacSha256Hex,
  computeOnePaySettlement,
  gatewayDisabledJsonResponse,
  isGatewayEnabled,
  isLocalPaymentSimulatorAllowed,
  verifyOnePayIpnSignature,
} from '../../src/lib/payments';
import {
  buildContentSecurityPolicy,
  verifySameOriginCsrf,
} from '../../src/lib/security/headers';
import { checkRateLimit } from '../../src/lib/security/rate-limit';
import { maskEmail, redactForLog, redactString } from '../../src/lib/security/redact';

describe('Unified Payment Flags, Guest Checkout & OnePAY Skeleton', () => {
  it('defaults all three online payment gateways to disabled (false)', () => {
    const emptyEnv = {};
    expect(isGatewayEnabled('paypal', emptyEnv)).toBe(false);
    expect(isGatewayEnabled('stripe', emptyEnv)).toBe(false);
    expect(isGatewayEnabled('onepay', emptyEnv)).toBe(false);

    const snapshot = buildPaymentsConfigSnapshot(emptyEnv, 'phamilash.com');
    expect(snapshot.anyOnlineGatewayEnabled).toBe(false);
    expect(snapshot.inquiryFallback.enabled).toBe(true);
    expect(snapshot.localSimulatorAllowed).toBe(false);
  });

  it('returns controlled 503 GATEWAY_DISABLED JSON response when a gateway is off', async () => {
    const res = gatewayDisabledJsonResponse('paypal');
    expect(res.status).toBe(503);
    const body = (await res.json()) as { ok: boolean; code: string; provider: string };
    expect(body.ok).toBe(false);
    expect(body.code).toBe('GATEWAY_DISABLED');
    expect(body.provider).toBe('paypal');
  });

  it('blocks local payment simulator on phamilash.com and workers.dev, allowing only opted-in loopback', () => {
    expect(
      isLocalPaymentSimulatorAllowed(
        { ALLOW_LOCAL_PAYMENT_SIMULATOR: 'true' },
        'phamilash.com',
      ),
    ).toBe(false);
    expect(
      isLocalPaymentSimulatorAllowed(
        { ALLOW_LOCAL_PAYMENT_SIMULATOR: 'true' },
        'phamilash-global.workers.dev',
      ),
    ).toBe(false);
    expect(
      isLocalPaymentSimulatorAllowed(
        { ALLOW_LOCAL_PAYMENT_SIMULATOR: 'false' },
        'localhost',
      ),
    ).toBe(false);
    expect(
      isLocalPaymentSimulatorAllowed(
        { ALLOW_LOCAL_PAYMENT_SIMULATOR: 'true' },
        '127.0.0.1',
      ),
    ).toBe(true);
  });

  it('configures PayPal JS SDK URL to enable card funding and never disable card', () => {
    const url = buildPayPalJsSdkUrl('AeTestClientId123', 'USD');
    expect(url).toContain('enable-funding=card%2Cpaylater');
    expect(url).not.toContain('disable-funding');
    expect(url).toContain('currency=USD');
  });

  it('computes OnePAY USD and VND settlement amounts accurately', () => {
    const usd = computeOnePaySettlement(4250, { ONEPAY_SETTLEMENT_CURRENCY: 'USD' });
    expect(usd).toEqual({
      settlementCurrency: 'USD',
      settlementAmountMinor: 4250,
      exchangeRate: 1,
    });

    const vnd = computeOnePaySettlement(1000, {
      ONEPAY_SETTLEMENT_CURRENCY: 'VND',
      ONEPAY_USD_TO_VND_RATE: '25400',
    });
    expect(vnd.settlementCurrency).toBe('VND');
    expect(vnd.settlementAmountMinor).toBe(254000);
    expect(vnd.exchangeRate).toBe(25400);
  });

  it('verifies OnePAY IPN HMAC signature with Web Crypto and fails closed on invalid input', async () => {
    const secret = 'test-onepay-secret-key';
    const unsigned = {
      amount_minor: '1000',
      currency: 'USD',
      order_ref: 'PHM-2026-1001',
    };
    const sig = await computeOnePayHmacSha256Hex(
      secret,
      'amount_minor=1000&currency=USD&order_ref=PHM-2026-1001',
    );
    expect(await verifyOnePayIpnSignature({ ...unsigned, secure_hash: sig }, secret)).toBe(true);
    expect(await verifyOnePayIpnSignature({ ...unsigned, secure_hash: 'BADSIG' }, secret)).toBe(false);
    expect(await verifyOnePayIpnSignature({ ...unsigned, secure_hash: sig }, '')).toBe(false);
  });
});

describe('Security Hardening — CSP, CSRF, Rate Limit & Log Redaction', () => {
  it('opens payment domains in CSP strictly when their feature flags are enabled', () => {
    const cspOff = buildContentSecurityPolicy({
      PAYPAL_ENABLED: 'false',
      STRIPE_ENABLED: 'false',
      ONEPAY_ENABLED: 'false',
    });
    expect(cspOff).not.toContain('paypal.com');
    expect(cspOff).not.toContain('js.stripe.com');
    expect(cspOff).toContain("frame-ancestors 'none'");

    const cspOn = buildContentSecurityPolicy({
      PAYPAL_ENABLED: 'true',
      STRIPE_ENABLED: 'true',
    });
    expect(cspOn).toContain('https://www.paypal.com');
    expect(cspOn).toContain('https://js.stripe.com');
  });

  it('blocks cross-origin API mutations while permitting same-origin and webhooks', () => {
    const url = new URL('https://phamilash.com/api/checkout');
    const evilReq = new Request(url, {
      method: 'POST',
      headers: { Origin: 'https://evil.example' },
    });
    expect(verifySameOriginCsrf(evilReq, url)).toBe(false);

    const okReq = new Request(url, {
      method: 'POST',
      headers: { Origin: 'https://phamilash.com' },
    });
    expect(verifySameOriginCsrf(okReq, url)).toBe(true);

    const whUrl = new URL('https://phamilash.com/api/webhooks/paypal');
    const whReq = new Request(whUrl, {
      method: 'POST',
      headers: { Origin: 'https://api-m.paypal.com' },
    });
    expect(verifySameOriginCsrf(whReq, whUrl)).toBe(true);
  });

  it('redacts emails, auth tokens, secrets, and card-like numbers from logs', () => {
    expect(maskEmail('artist@phamilash.com')).toBe('ar***@phamilash.com');
    expect(redactString('Contact artist@test.com with Bearer secretToken123')).toBe(
      'Contact [redacted-email] with Bearer [redacted]',
    );
    const clean = redactForLog({
      orderNumber: 'PHM-1',
      customerEmail: 'buyer@studio.com',
      apiSecret: 'super-secret',
      authorization: 'Bearer abc',
    }) as Record<string, unknown>;
    expect(clean.orderNumber).toBe('PHM-1');
    expect(clean.customerEmail).toBe('[REDACTED]');
    expect(clean.apiSecret).toBe('[REDACTED]');
    expect(clean.authorization).toBe('[REDACTED]');
  });

  it('enforces per-key rate limits within time window', () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit({ key, limit: 2, windowSeconds: 60 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowSeconds: 60 }).allowed).toBe(true);
    expect(checkRateLimit({ key, limit: 2, windowSeconds: 60 }).allowed).toBe(false);
  });
});
