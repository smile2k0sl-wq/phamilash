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
