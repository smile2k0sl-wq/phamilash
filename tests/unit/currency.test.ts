import { describe, expect, it } from 'vitest';
import {
  COUNTRY_MARKETS,
  calculateFreeShippingProgress,
  calculateSavePercent,
  convertUsdCentsToDisplayAmount,
  formatMoneyFromUsdCents,
  getCountryMarket,
  getTieredDiscountForQuantity,
} from '../../src/lib/utils/currency';

describe('Currency & Pricing Utilities', () => {
  it('provides a full global country market directory with US & Canada pinned first', () => {
    expect(COUNTRY_MARKETS.length).toBeGreaterThanOrEqual(200);
    expect(COUNTRY_MARKETS[0].iso2).toBe('US');
    expect(COUNTRY_MARKETS[1].iso2).toBe('CA');
    expect(getCountryMarket('VN').currencyCode).toBe('VND');
    expect(getCountryMarket('JP').currencyCode).toBe('JPY');
    expect(getCountryMarket('FR').shippingZone).toBe('europe');
  });

  it('formats base USD cents accurately', () => {
    expect(formatMoneyFromUsdCents(4200, 'USD')).toBe('$42.00');
    expect(formatMoneyFromUsdCents(15650, 'USD')).toBe('$156.50');
  });

  it('converts and formats multi-region display currencies cleanly', () => {
    expect(convertUsdCentsToDisplayAmount(10000, 'CAD')).toBe(138);
    expect(formatMoneyFromUsdCents(10000, 'CAD')).toBe('CA$138.00');
    expect(formatMoneyFromUsdCents(10000, 'EUR')).toBe('€92.00');
    expect(formatMoneyFromUsdCents(10000, 'GBP')).toBe('£79.00');
    // VND rounds cleanly to nearest 1,000
    expect(convertUsdCentsToDisplayAmount(4200, 'VND')).toBe(1067000);
    expect(formatMoneyFromUsdCents(4200, 'VND')).toBe('1,067,000₫');
  });

  it('calculates Save XX% badge percentage from compare_at_price', () => {
    expect(calculateSavePercent(4200, 5000)).toBe(16);
    expect(calculateSavePercent(15600, 19500)).toBe(20);
    expect(calculateSavePercent(4200, null)).toBeNull();
    expect(calculateSavePercent(4200, 4200)).toBeNull();
  });

  it('computes tiered volume pricing rules accurately', () => {
    expect(getTieredDiscountForQuantity(2).discountPercent).toBe(0);
    expect(getTieredDiscountForQuantity(3).discountPercent).toBe(5);
    expect(getTieredDiscountForQuantity(6).discountPercent).toBe(10);
    expect(getTieredDiscountForQuantity(12).discountPercent).toBe(15);
  });

  it('calculates regional free shipping progress bar by shipping zone', () => {
    const usProgress = calculateFreeShippingProgress(10000, 'USD');
    expect(usProgress.zone.id).toBe('north_america');
    expect(usProgress.remainingUsdCents).toBe(5000);
    expect(usProgress.unlocked).toBe(false);

    const usUnlocked = calculateFreeShippingProgress(15000, 'USD');
    expect(usUnlocked.unlocked).toBe(true);
    expect(usUnlocked.percent).toBe(100);

    const auProgress = calculateFreeShippingProgress(15000, 'AUD');
    expect(auProgress.zone.id).toBe('australia');
    expect(auProgress.unlocked).toBe(false);
    expect(auProgress.remainingUsdCents).toBe(1500);
  });
});
