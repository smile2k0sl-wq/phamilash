export interface SapoConfig {
  storeDomain: string;
  apiKey: string;
  apiSecret: string;
}

export interface SapoOrderLinePayload {
  sku: string;
  title: string;
  variantTitle: string;
  quantity: number;
  unitPriceUsd: number;
  sapoVariantId?: string | null;
  sapoSku?: string | null;
}

export interface SapoOrderPushPayload {
  orderNumber: string;
  customerEmail: string;
  customerName: string;
  shippingAddress: string;
  currency: 'USD';
  totalUsd: number;
  note?: string;
  lines: SapoOrderLinePayload[];
}

export interface SapoSyncResult {
  ok: boolean;
  skipped?: boolean;
  sapoOrderId?: string;
  message: string;
}

export interface SapoInventoryItem {
  sku: string;
  available: number;
  sapoVariantId?: string;
}

export interface SapoInventoryAdjustLine {
  variantId?: string;
  sku: string;
  sapoVariantId?: string | null;
  sapoSku?: string | null;
  quantity: number;
}

export interface SapoInventoryAdjustDetail {
  sku: string;
  sapoVariantId: string;
  previousQty?: number;
  newQty?: number;
  ok: boolean;
  method?: 'variant_put' | 'inventory_levels_adjust';
  error?: string;
}

export interface SapoInventoryAdjustResult {
  ok: boolean;
  skipped?: boolean;
  direction: 'deduct' | 'restock';
  adjusted: number;
  failed: number;
  details: SapoInventoryAdjustDetail[];
  message: string;
}

export interface SapoConnectionStatus {
  ok: boolean;
  skipped?: boolean;
  storeDomain?: string;
  productCount?: number;
  locations?: Array<{ id: number; name: string }>;
  message: string;
}

export interface SapoFullPullResult {
  ok: boolean;
  skipped?: boolean;
  pagesFetched: number;
  sapoVariantsSeen: number;
  matchedInD1: number;
  stockUpdated: number;
  unchanged: number;
  message: string;
}
