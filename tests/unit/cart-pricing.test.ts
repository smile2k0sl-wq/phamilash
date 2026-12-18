import { describe, expect, it } from 'vitest';
import { MockRepository } from '../../src/lib/repositories/mock-repository';
import { calculateServerCart } from '../../src/lib/utils/cart-pricing';

describe('Server-Side Cart Pricing (Zero Client Price Trust)', () => {
  const repo = new MockRepository();

  it('recalculates USD prices authoritatively and applies tiered + coupon discounts', async () => {
    const variantLookup = await repo.getVariantBySku('PM-SS-BLK-5D-CC-12MM');
    expect(variantLookup).not.toBeNull();

    const calc = await calculateServerCart(
      repo,
      [{ variantId: variantLookup!.variant.id, quantity: 3 }],
      { couponCode: 'WELCOME10', displayCurrency: 'USD' },
    );

    // 3 * $42.00 = $126.00 (12600 cents)
    expect(calc.subtotalUsdCents).toBe(12600);
    // Buy 3+ Save 5% -> 630 cents off -> 11970 cents
    expect(calc.tieredDiscountPercent).toBe(5);
    expect(calc.tieredDiscountUsdCents).toBe(630);
    // WELCOME10 -> 10% off 11970 = 1197 cents off -> 10773 cents
    expect(calc.couponCode).toBe('WELCOME10');
    expect(calc.couponDiscountUsdCents).toBe(1197);
    // Under $150 North America threshold -> $12.00 shipping
    expect(calc.shippingUsdCents).toBe(1200);
    expect(calc.chargedCurrency).toBe('USD');
    expect(calc.totalUsdCents).toBe(11973);
  });

  it('unlocks free shipping when discounted subtotal reaches zone threshold', async () => {
    const kit = await repo.getVariantBySku('KIT-PRO-CC');
    expect(kit).not.toBeNull();

    const calc = await calculateServerCart(
      repo,
      [{ variantId: kit!.variant.id, quantity: 1 }],
      { displayCurrency: 'USD' },
    );

    // $156.00 >= $150.00 US threshold
    expect(calc.freeShippingProgress.unlocked).toBe(true);
    expect(calc.shippingUsdCents).toBe(0);
    expect(calc.totalUsdCents).toBe(15600);
  });

  it('computes $0.00 shipping when shippingMethod is pickup regardless of threshold', async () => {
    const variantLookup = await repo.getVariantBySku('PM-SS-BLK-5D-CC-12MM');
    expect(variantLookup).not.toBeNull();

    const calc = await calculateServerCart(
      repo,
      [{ variantId: variantLookup!.variant.id, quantity: 1 }],
      { displayCurrency: 'USD', shippingMethod: 'pickup' },
    );

    // 1 * $42.00 = $42.00 (4200 cents), normally $12.00 shipping, $0.00 for pickup
    expect(calc.subtotalUsdCents).toBe(4200);
    expect(calc.shippingUsdCents).toBe(0);
    expect(calc.totalUsdCents).toBe(4200);
  });
});
