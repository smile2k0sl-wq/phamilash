import { getWorkerEnv } from '../env';
import type {
  SapoConfig,
  SapoInventoryItem,
  SapoOrderPushPayload,
  SapoSyncResult,
} from './types';

export async function resolveSapoConfig(
  override?: Partial<SapoConfig>,
): Promise<SapoConfig | null> {
  const env = override ? null : await getWorkerEnv();
  const storeDomain = (override?.storeDomain ?? env?.SAPO_STORE_DOMAIN ?? '')
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
  const apiKey = (override?.apiKey ?? env?.SAPO_API_KEY ?? '').trim();
  const apiSecret = (override?.apiSecret ?? env?.SAPO_API_SECRET ?? '').trim();

  if (!storeDomain || !apiKey || !apiSecret) {
    return null;
  }
  return { storeDomain, apiKey, apiSecret };
}

/**
 * Builds the standardized Sapo Admin API order payload from an international USD order.
 */
export function buildSapoOrderBody(payload: SapoOrderPushPayload) {
  return {
    order: {
      source_name: 'phami-lash-global',
      tags: ['phami-lash-global', 'international-usd'],
      email: payload.customerEmail,
      note: [
        `Phami Lash Global Order ${payload.orderNumber} (Charged ${payload.totalUsd.toFixed(2)} USD)`,
        payload.note?.trim() || '',
      ]
        .filter(Boolean)
        .join(' | '),
      financial_status: 'paid',
      shipping_address: {
        first_name: payload.customerName,
        address1: payload.shippingAddress,
      },
      line_items: payload.lines.map((line) => {
        const variantIdRaw = line.sapoVariantId?.trim() ?? '';
        return {
          sku: line.sapoSku?.trim() || line.sku,
          ...(/^\d+$/.test(variantIdRaw) ? { variant_id: Number(variantIdRaw) } : {}),
          title: line.title,
          variant_title: line.variantTitle,
          quantity: line.quantity,
          price: line.unitPriceUsd.toFixed(2),
        };
      }),
    },
  };
}

/**
 * Pushes a paid USD order to Sapo POS/Admin API.
 * Safe no-op (`skipped: true`) when Sapo credentials are not yet configured.
 */
export async function pushOrderToSapo(
  payload: SapoOrderPushPayload,
  options?: {
    config?: Partial<SapoConfig>;
    fetchImpl?: typeof fetch;
  },
): Promise<SapoSyncResult> {
  const cfg = await resolveSapoConfig(options?.config);
  if (!cfg) {
    return {
      ok: true,
      skipped: true,
      message: 'Sapo sync skipped (SAPO_STORE_DOMAIN / API credentials not configured yet).',
    };
  }

  try {
    const fetcher = options?.fetchImpl ?? fetch;
    const authHeader = `Basic ${btoa(`${cfg.apiKey}:${cfg.apiSecret}`)}`;
    const res = await fetcher(`https://${cfg.storeDomain}/admin/orders.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: authHeader,
      },
      body: JSON.stringify(buildSapoOrderBody(payload)),
    });

    if (!res.ok) {
      return {
        ok: false,
        message: `Sapo API returned HTTP ${res.status}`,
      };
    }

    const data = (await res.json()) as { order?: { id?: string | number } };
    return {
      ok: true,
      sapoOrderId: data.order?.id ? String(data.order.id) : undefined,
      message: 'Order synced to Sapo successfully.',
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Sapo network error.',
    };
  }
}

/**
 * Pulls inventory levels by SKU list from Sapo (ready for scheduled Cron sync once connected).
 */
export async function fetchSapoInventorySnapshot(
  skus: string[],
  options?: {
    config?: Partial<SapoConfig>;
    fetchImpl?: typeof fetch;
  },
): Promise<{ ok: boolean; skipped?: boolean; items: SapoInventoryItem[] }> {
  const cfg = await resolveSapoConfig(options?.config);
  if (!cfg || skus.length === 0) {
    return { ok: true, skipped: true, items: [] };
  }

  try {
    const fetcher = options?.fetchImpl ?? fetch;
    const authHeader = `Basic ${btoa(`${cfg.apiKey}:${cfg.apiSecret}`)}`;
    const res = await fetcher(
      `https://${cfg.storeDomain}/admin/variants.json?limit=250`,
      {
        headers: { Authorization: authHeader },
      },
    );
    if (!res.ok) return { ok: false, items: [] };
    const data = (await res.json()) as {
      variants?: Array<{
        id?: number | string;
        sku?: string;
        inventory_quantity?: number;
      }>;
    };
    const skuSet = new Set(skus.map((s) => s.toUpperCase()));
    const items: SapoInventoryItem[] = [];
    for (const v of data.variants ?? []) {
      const matchesSku = !!v.sku && skuSet.has(v.sku.toUpperCase());
      const matchesId = v.id != null && skuSet.has(String(v.id).toUpperCase());
      if (matchesSku || matchesId) {
        items.push({
          sku: v.sku ?? String(v.id),
          available: Math.max(0, Number(v.inventory_quantity ?? 0)),
          sapoVariantId: v.id ? String(v.id) : undefined,
        });
      }
    }
    return { ok: true, items };
  } catch {
    return { ok: false, items: [] };
  }
}
