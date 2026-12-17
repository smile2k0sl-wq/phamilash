import { describe, expect, it, vi } from 'vitest';
import { MockRepository } from '../../src/lib/repositories/mock-repository';
import {
  buildOrderConfirmationEmailHtml,
  computeStripeHmacHex,
  markOrderPaidIdempotent,
  verifyStripeWebhookSignature,
} from '../../src/lib/payments';

describe('Phase 3 — Payments, Webhooks, Idempotency & Email', () => {
  it('verifies valid Stripe HMAC-SHA256 webhook signatures and rejects tampered/expired payloads', async () => {
    const secret = 'whsec_test_secret_12345';
    const rawBody = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });
    const now = 1765980000;
    const validSig = await computeStripeHmacHex(secret, `${now}.${rawBody}`);

    const isValid = await verifyStripeWebhookSignature(
      rawBody,
      `t=${now},v1=${validSig}`,
      secret,
      { nowSeconds: now + 30 },
    );
    expect(isValid).toBe(true);

    // Tampered payload rejected
    const isTampered = await verifyStripeWebhookSignature(
      `${rawBody} `,
      `t=${now},v1=${validSig}`,
      secret,
      { nowSeconds: now + 30 },
    );
    expect(isTampered).toBe(false);

    // Expired timestamp (>300s) rejected
    const isExpired = await verifyStripeWebhookSignature(
      rawBody,
      `t=${now},v1=${validSig}`,
      secret,
      { nowSeconds: now + 600 },
    );
    expect(isExpired).toBe(false);
  });

  it('enforces idempotency on duplicate webhooks: decrements stock once and emails once', async () => {
    const repo = new MockRepository();
    const lookup = await repo.getVariantBySku('TWZ-LBOOT-90');
    expect(lookup).not.toBeNull();
    const initialStock = lookup!.variant.stockQuantity;

    // 1. Create pending order (stock untouched)
    const pendingOrder = await repo.createOrder({
      customerEmail: 'salon@example.com',
      customerName: 'Hannah Studio',
      shippingAddress: { city: 'Austin', country: 'United States' },
      shippingZone: 'north_america',
      orderNote: '',
      displayCurrency: 'USD',
      subtotalCents: 5800,
      shippingCents: 1200,
      discountCents: 0,
      totalCents: 7000,
      paymentProvider: 'stripe',
      initialPaymentStatus: 'pending',
      items: [
        {
          variantId: lookup!.variant.id,
          sku: lookup!.variant.sku,
          titleSnapshot: lookup!.product.title,
          variantSnapshot: 'Standard',
          quantity: 2,
          unitPriceCents: 2900,
        },
      ],
    });

    expect(pendingOrder.paymentStatus).toBe('pending');
    expect((await repo.getVariantById(lookup!.variant.id))!.variant.stockQuantity).toBe(
      initialStock,
    );

    const mockEmail = vi.fn().mockResolvedValue({
      sent: true,
      mode: 'resend' as const,
      messageId: 're_test_1',
    });

    // 2. First payment confirmation (e.g. Stripe webhook arrives)
    const first = await markOrderPaidIdempotent({
      repo,
      env: {},
      orderId: pendingOrder.id,
      paymentIntentId: 'pi_123',
      siteOrigin: 'https://phamilash.com',
      emailDispatcher: mockEmail,
    });

    expect(first.ok).toBe(true);
    expect(first.alreadyProcessed).toBe(false);
    expect(first.order?.paymentStatus).toBe('paid');
    expect((await repo.getVariantById(lookup!.variant.id))!.variant.stockQuantity).toBe(
      initialStock - 2,
    );
    expect(mockEmail).toHaveBeenCalledTimes(1);

    // 3. Duplicate webhook / concurrent return URL replay -> MUST BE IDEMPOTENT
    const replay = await markOrderPaidIdempotent({
      repo,
      env: {},
      orderId: pendingOrder.id,
      paymentIntentId: 'pi_123',
      siteOrigin: 'https://phamilash.com',
      emailDispatcher: mockEmail,
    });

    expect(replay.ok).toBe(true);
    expect(replay.alreadyProcessed).toBe(true);
    // Stock NOT decremented a second time!
    expect((await repo.getVariantById(lookup!.variant.id))!.variant.stockQuantity).toBe(
      initialStock - 2,
    );
    // Confirmation email NOT sent twice!
    expect(mockEmail).toHaveBeenCalledTimes(1);
  });

  it('handles failed/declined payment cleanly without deducting stock', async () => {
    const repo = new MockRepository();
    const lookup = await repo.getVariantBySku('TWZ-ISO-CRV');
    const initialStock = lookup!.variant.stockQuantity;

    const pendingOrder = await repo.createOrder({
      customerEmail: 'declined@example.com',
      customerName: 'Test Buyer',
      shippingAddress: { city: 'Toronto', country: 'Canada' },
      shippingZone: 'north_america',
      orderNote: '',
      displayCurrency: 'CAD',
      subtotalCents: 2400,
      shippingCents: 1200,
      discountCents: 0,
      totalCents: 3600,
      paymentProvider: 'paypal',
      initialPaymentStatus: 'pending',
      items: [
        {
          variantId: lookup!.variant.id,
          sku: lookup!.variant.sku,
          titleSnapshot: lookup!.product.title,
          variantSnapshot: 'Curved Isolation',
          quantity: 1,
          unitPriceCents: 2400,
        },
      ],
    });

    const failed = await repo.markOrderFailed(pendingOrder.id);
    expect(failed?.paymentStatus).toBe('failed');
    expect((await repo.getVariantById(lookup!.variant.id))!.variant.stockQuantity).toBe(
      initialStock,
    );
  });

  it('builds USD order confirmation email containing order number and tracking link', async () => {
    const repo = new MockRepository();
    const order = await repo.getOrderByNumber('PHM-2026-8842');
    expect(order).not.toBeNull();

    const email = buildOrderConfirmationEmailHtml(order!, 'https://phamilash.com');
    expect(email.subject).toContain('PHM-2026-8842');
    expect(email.html).toContain('$119.35 USD');
    expect(email.html).toContain('/pages/track-order?order=PHM-2026-8842');
  });
});
