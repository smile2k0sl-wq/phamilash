import type { CommerceRepository } from '../repositories/types';
import type {
  ClientCartItem,
  CurrencyCode,
  ShippingZoneConfig,
  ShippingZoneId,
} from '../types';
import {
  calculateFreeShippingProgress,
  getTieredDiscountForQuantity,
} from './currency';

export interface PricedCartLine {
  variantId: string;
  productId: string;
  productSlug: string;
  title: string;
  sku: string;
  optionLabel: string;
  imageUrl: string;
  quantity: number;
  unitPriceUsdCents: number;
  lineTotalUsdCents: number;
  stockQuantity: number;
  inStock: boolean;
}

export interface ServerCartCalculation {
  lines: PricedCartLine[];
  totalItemQuantity: number;
  subtotalUsdCents: number;
  tieredDiscountPercent: number;
  tieredDiscountLabel: string | null;
  tieredDiscountUsdCents: number;
  couponCode: string | null;
  couponDiscountUsdCents: number;
  couponError: string | null;
  shippingUsdCents: number;
  freeShippingProgress: ReturnType<typeof calculateFreeShippingProgress>;
  totalUsdCents: number;
  chargedCurrency: 'USD';
  displayCurrency: CurrencyCode;
}

/**
 * Server-side cart pricing engine.
 * Client payloads only supply variantId, quantity, and optional couponCode.
 * All USD prices, inventory checks, tiered discounts, and shipping thresholds
 * are calculated authoritatively from the active CommerceRepository.
 */
export async function calculateServerCart(
  repo: CommerceRepository,
  items: ClientCartItem[],
  options: {
    couponCode?: string | null;
    displayCurrency?: CurrencyCode;
    countryIso2?: string;
    shippingZonesOverride?: Record<ShippingZoneId, ShippingZoneConfig>;
    shippingMethod?: 'standard' | 'express' | 'pickup';
  } = {},
): Promise<ServerCartCalculation> {
  const displayCurrency = options.displayCurrency ?? 'USD';
  const lines: PricedCartLine[] = [];

  const normalizedItems = items
    .map((item) => ({
      variantId: item.variantId,
      qty: Math.max(0, Math.floor(item.quantity)),
    }))
    .filter((item) => item.qty > 0);

  if (normalizedItems.length > 0) {
    const uniqueVariantIds = Array.from(
      new Set(normalizedItems.map((i) => i.variantId)),
    );
    // Batch-resolve catalog metadata (from 3-tier cache) + authoritative live stock/price (1 indexed D1 query)
    const [allProducts, liveInventory] = await Promise.all([
      repo.getProducts().catch(() => []),
      repo.getInventoryByVariantIds(uniqueVariantIds).catch(() => []),
    ]);

    const cachedVariantMap = new Map<
      string,
      {
        product: (typeof allProducts)[number];
        variant: (typeof allProducts)[number]['variants'][number];
      }
    >();
    for (const product of allProducts) {
      for (const variant of product.variants) {
        cachedVariantMap.set(variant.id, { product, variant });
      }
    }

    const liveInvMap = new Map(liveInventory.map((inv) => [inv.variantId, inv]));

    for (const { variantId, qty } of normalizedItems) {
      const found =
        cachedVariantMap.get(variantId) ?? (await repo.getVariantById(variantId));
      if (!found) continue;

      const { product, variant } = found;
      const liveInv = liveInvMap.get(variant.id);
      const unitPriceUsdCents = liveInv
        ? liveInv.priceUsdCents
        : variant.priceUsdCents;
      const stockQuantity = liveInv
        ? liveInv.stockQuantity
        : variant.stockQuantity;
      const isVariantSellable = liveInv ? liveInv.inStock : variant.isActive;

      lines.push({
        variantId: variant.id,
        productId: product.id,
        productSlug: product.slug,
        title: product.title,
        sku: variant.sku,
        optionLabel: variant.optionLabel ?? variant.sku,
        imageUrl: variant.imageUrl ?? product.images[0] ?? '',
        quantity: qty,
        unitPriceUsdCents,
        lineTotalUsdCents: unitPriceUsdCents * qty,
        stockQuantity,
        inStock: isVariantSellable && stockQuantity >= qty,
      });
    }
  }

  const totalItemQuantity = lines.reduce((sum, l) => sum + l.quantity, 0);
  const subtotalUsdCents = lines.reduce((sum, l) => sum + l.lineTotalUsdCents, 0);

  const tiered = getTieredDiscountForQuantity(totalItemQuantity);
  const tieredDiscountUsdCents = Math.round(
    (subtotalUsdCents * tiered.discountPercent) / 100,
  );
  const afterTieredCents = Math.max(0, subtotalUsdCents - tieredDiscountUsdCents);

  let appliedCouponCode: string | null = null;
  let couponDiscountUsdCents = 0;
  let couponError: string | null = null;

  if (options.couponCode && options.couponCode.trim().length > 0) {
    const coupon = await repo.getCouponByCode(options.couponCode);
    if (!coupon) {
      couponError = 'Invalid or expired promo code.';
    } else if (afterTieredCents < coupon.minOrderCents) {
      couponError = `Minimum order of $${(coupon.minOrderCents / 100).toFixed(2)} USD required for ${coupon.code}.`;
    } else {
      appliedCouponCode = coupon.code;
      if (coupon.discountType === 'percent') {
        couponDiscountUsdCents = Math.round(
          (afterTieredCents * coupon.discountValue) / 100,
        );
      } else {
        couponDiscountUsdCents = Math.min(afterTieredCents, coupon.discountValue);
      }
    }
  }

  const discountedSubtotalCents = Math.max(
    0,
    afterTieredCents - couponDiscountUsdCents,
  );

  const freeShippingProgress = calculateFreeShippingProgress(
    discountedSubtotalCents,
    options.countryIso2 ?? displayCurrency,
    options.shippingZonesOverride,
  );

  const shippingUsdCents =
    lines.length === 0 || options.shippingMethod === 'pickup'
      ? 0
      : options.shippingMethod === 'express'
        ? freeShippingProgress.zone.expressRateUsdCents
        : freeShippingProgress.unlocked
          ? 0
          : freeShippingProgress.zone.standardRateUsdCents;

  const totalUsdCents = discountedSubtotalCents + shippingUsdCents;

  return {
    lines,
    totalItemQuantity,
    subtotalUsdCents,
    tieredDiscountPercent: tiered.discountPercent,
    tieredDiscountLabel: tiered.activeRule?.label ?? null,
    tieredDiscountUsdCents,
    couponCode: appliedCouponCode,
    couponDiscountUsdCents,
    couponError,
    shippingUsdCents,
    freeShippingProgress,
    totalUsdCents,
    chargedCurrency: 'USD',
    displayCurrency,
  };
}
