/// <reference types="@cloudflare/workers-types" />
import { getWorkerEnv } from '../env';
import type {
  SapoConfig,
  SapoConnectionStatus,
  SapoFullPullResult,
  SapoInventoryAdjustDetail,
  SapoInventoryAdjustLine,
  SapoInventoryAdjustResult,
  SapoInventoryItem,
  SapoOrderPushPayload,
  SapoSyncResult,
} from './types';

function makeAuthHeader(cfg: SapoConfig): string {
  return `Basic ${btoa(`${cfg.apiKey}:${cfg.apiSecret}`)}`;
}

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
 * Note: Phami Lash operates in 2-way Inventory-Only Sync mode (orders stay isolated in /mi-tam
 * so international web orders never mix with marketplace/POS orders on Sapo).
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
 * Legacy optional order-push helper (not called automatically; Phami Lash uses 2-way Inventory-Only sync).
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
    const res = await fetcher(`https://${cfg.storeDomain}/admin/orders.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: makeAuthHeader(cfg),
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
 * Read-only live connection test against Sapo Admin API (verifies products count & locations).
 */
export async function testSapoConnection(options?: {
  config?: Partial<SapoConfig>;
  fetchImpl?: typeof fetch;
}): Promise<SapoConnectionStatus> {
  const cfg = await resolveSapoConfig(options?.config);
  if (!cfg) {
    return {
      ok: false,
      skipped: true,
      message: 'Chưa cấu hình đầy đủ SAPO_STORE_DOMAIN / SAPO_API_KEY / SAPO_API_SECRET.',
    };
  }

  const fetcher = options?.fetchImpl ?? fetch;
  const auth = makeAuthHeader(cfg);

  try {
    const countRes = await fetcher(`https://${cfg.storeDomain}/admin/products/count.json`, {
      headers: { Authorization: auth, Accept: 'application/json' },
    });
    if (!countRes.ok) {
      return {
        ok: false,
        storeDomain: cfg.storeDomain,
        message: `Sapo trả về HTTP ${countRes.status}. Kiểm tra lại API Key / Secret hoặc quyền "Sản phẩm: Đọc và ghi".`,
      };
    }
    const countData = (await countRes.json()) as { count?: number };

    let locations: Array<{ id: number; name: string }> = [];
    try {
      const locRes = await fetcher(`https://${cfg.storeDomain}/admin/locations.json`, {
        headers: { Authorization: auth, Accept: 'application/json' },
      });
      if (locRes.ok) {
        const locData = (await locRes.json()) as {
          locations?: Array<{ id?: number; name?: string; active?: boolean }>;
        };
        locations = (locData.locations ?? [])
          .filter((l) => typeof l.id === 'number')
          .map((l) => ({ id: Number(l.id), name: String(l.name ?? `Location ${l.id}`) }));
      }
    } catch {
      /* locations endpoint is optional on single-location Sapo stores */
    }

    return {
      ok: true,
      storeDomain: cfg.storeDomain,
      productCount: Number(countData.count ?? 0),
      locations,
      message: `Kết nối Sapo thành công (${cfg.storeDomain} · ${Number(countData.count ?? 0)} sản phẩm).`,
    };
  } catch (err) {
    return {
      ok: false,
      storeDomain: cfg.storeDomain,
      message: err instanceof Error ? err.message : 'Lỗi kết nối mạng tới Sapo.',
    };
  }
}

/**
 * 2-Way Inventory-Only Sync (Phami Lash -> Sapo) WITHOUT creating any Sapo order.
 * Deducts (on paid checkout) or restocks (on refund/cancel) ONLY `inventory_quantity`
 * on Sapo so Shopee / TikTok / POS never oversell, while Sapo's order list stays 100% clean.
 */
export async function adjustSapoInventoryForOrder(
  lines: SapoInventoryAdjustLine[],
  direction: 'deduct' | 'restock',
  options?: {
    config?: Partial<SapoConfig>;
    fetchImpl?: typeof fetch;
  },
): Promise<SapoInventoryAdjustResult> {
  const cfg = await resolveSapoConfig(options?.config);
  if (!cfg || lines.length === 0) {
    return {
      ok: true,
      skipped: true,
      direction,
      adjusted: 0,
      failed: 0,
      details: [],
      message: 'Sapo inventory sync skipped (not configured or no lines).',
    };
  }

  const fetcher = options?.fetchImpl ?? fetch;
  const auth = makeAuthHeader(cfg);

  // Aggregate duplicate lines pointing to the same numeric sapoVariantId
  const aggregated = new Map<string, { sku: string; sapoVariantId: string; quantity: number }>();
  for (const line of lines) {
    const id = (line.sapoVariantId ?? '').trim();
    const qty = Math.max(0, Math.round(Number(line.quantity ?? 0)));
    if (!/^\d+$/.test(id) || qty <= 0) continue;
    const prev = aggregated.get(id);
    if (prev) {
      prev.quantity += qty;
    } else {
      aggregated.set(id, {
        sku: line.sapoSku?.trim() || line.sku,
        sapoVariantId: id,
        quantity: qty,
      });
    }
  }

  if (aggregated.size === 0) {
    return {
      ok: true,
      skipped: true,
      direction,
      adjusted: 0,
      failed: 0,
      details: [],
      message: 'No numeric sapoVariantId found on order lines.',
    };
  }

  let cachedDefaultLocationId: number | null | undefined;
  const getDefaultLocationId = async (): Promise<number | null> => {
    if (cachedDefaultLocationId !== undefined) return cachedDefaultLocationId;
    try {
      const res = await fetcher(`https://${cfg.storeDomain}/admin/locations.json`, {
        headers: { Authorization: auth, Accept: 'application/json' },
      });
      if (!res.ok) {
        cachedDefaultLocationId = null;
        return null;
      }
      const data = (await res.json()) as {
        locations?: Array<{ id?: number; is_default?: boolean; active?: boolean }>;
      };
      const list = data.locations ?? [];
      const chosen =
        list.find((l) => l.is_default && typeof l.id === 'number') ??
        list.find((l) => l.active !== false && typeof l.id === 'number') ??
        list[0];
      cachedDefaultLocationId = typeof chosen?.id === 'number' ? chosen.id : null;
      return cachedDefaultLocationId;
    } catch {
      cachedDefaultLocationId = null;
      return null;
    }
  };

  const details: SapoInventoryAdjustDetail[] = [];
  let adjusted = 0;
  let failed = 0;

  for (const item of aggregated.values()) {
    const delta = direction === 'deduct' ? -item.quantity : item.quantity;
    try {
      // Step 1: Read current Sapo variant inventory
      const getRes = await fetcher(
        `https://${cfg.storeDomain}/admin/variants/${item.sapoVariantId}.json`,
        { headers: { Authorization: auth, Accept: 'application/json' } },
      );
      if (!getRes.ok) {
        failed++;
        details.push({
          sku: item.sku,
          sapoVariantId: item.sapoVariantId,
          ok: false,
          error: `GET variant returned HTTP ${getRes.status}`,
        });
        continue;
      }

      const getData = (await getRes.json()) as {
        variant?: {
          id?: number | string;
          inventory_quantity?: number;
          inventory_management?: string | null;
          inventory_item_id?: number | string | null;
        };
      };
      const currentQty = Math.max(0, Number(getData.variant?.inventory_quantity ?? 0));
      const newQty = Math.max(0, currentQty + delta);
      const inventoryItemId = getData.variant?.inventory_item_id;

      // Step 2: Update ONLY inventory_quantity on Sapo Variant (never touch title/price/orders!)
      const putRes = await fetcher(
        `https://${cfg.storeDomain}/admin/variants/${item.sapoVariantId}.json`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: auth,
            Accept: 'application/json',
          },
          body: JSON.stringify({
            variant: {
              id: Number(item.sapoVariantId),
              inventory_quantity: newQty,
              ...(getData.variant?.inventory_management
                ? { inventory_management: getData.variant.inventory_management }
                : {}),
            },
          }),
        },
      );

      if (putRes.ok) {
        adjusted++;
        details.push({
          sku: item.sku,
          sapoVariantId: item.sapoVariantId,
          previousQty: currentQty,
          newQty,
          ok: true,
          method: 'variant_put',
        });
        continue;
      }

      // Step 3: Multi-location fallback via /admin/inventory_levels/adjust.json
      if ((putRes.status === 422 || putRes.status === 400) && inventoryItemId != null) {
        const locationId = await getDefaultLocationId();
        if (locationId != null) {
          const adjRes = await fetcher(
            `https://${cfg.storeDomain}/admin/inventory_levels/adjust.json`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: auth,
                Accept: 'application/json',
              },
              body: JSON.stringify({
                location_id: locationId,
                inventory_item_id: Number(inventoryItemId),
                available_adjustment: delta,
              }),
            },
          );
          if (adjRes.ok) {
            adjusted++;
            details.push({
              sku: item.sku,
              sapoVariantId: item.sapoVariantId,
              previousQty: currentQty,
              newQty,
              ok: true,
              method: 'inventory_levels_adjust',
            });
            continue;
          }
          failed++;
          details.push({
            sku: item.sku,
            sapoVariantId: item.sapoVariantId,
            previousQty: currentQty,
            ok: false,
            error: `inventory_levels/adjust returned HTTP ${adjRes.status}`,
          });
          continue;
        }
      }

      failed++;
      details.push({
        sku: item.sku,
        sapoVariantId: item.sapoVariantId,
        previousQty: currentQty,
        ok: false,
        error: `PUT variant returned HTTP ${putRes.status}`,
      });
    } catch (err) {
      failed++;
      details.push({
        sku: item.sku,
        sapoVariantId: item.sapoVariantId,
        ok: false,
        error: err instanceof Error ? err.message : 'Sapo network error',
      });
    }
  }

  return {
    ok: failed === 0,
    direction,
    adjusted,
    failed,
    details,
    message:
      failed === 0
        ? `Đã ${direction === 'deduct' ? 'trừ' : 'hoàn'} tồn kho trên Sapo cho ${adjusted} biến thể (không tạo đơn).`
        : `Đã cập nhật ${adjusted} biến thể, lỗi ${failed} biến thể trên Sapo.`,
  };
}

/**
 * Full Inventory Reconciliation (Sapo -> Phami Lash D1).
 * Paginates Sapo variants and updates ONLY `stock_quantity` in D1 where values differ.
 * Preserves 100% of manual EN titles, USD prices, images, and SEO descriptions in /mi-tam.
 */
export async function pullAllSapoInventoryToD1(options?: {
  config?: Partial<SapoConfig>;
  db?: D1Database;
  fetchImpl?: typeof fetch;
  maxPages?: number;
}): Promise<SapoFullPullResult> {
  const env = await getWorkerEnv();
  const cfg = await resolveSapoConfig(options?.config);
  const db = options?.db ?? env.DB;

  if (!cfg || !db) {
    return {
      ok: true,
      skipped: true,
      pagesFetched: 0,
      sapoVariantsSeen: 0,
      matchedInD1: 0,
      stockUpdated: 0,
      unchanged: 0,
      message: 'Bỏ qua đồng bộ kho Sapo (chưa cấu hình đủ Sapo hoặc D1).',
    };
  }

  const fetcher = options?.fetchImpl ?? fetch;
  const auth = makeAuthHeader(cfg);
  const maxPages = Math.min(35, Math.max(1, options?.maxPages ?? 25));

  // Load current D1 variants once (3,215 lightweight rows)
  const localRows = await db
    .prepare(
      `SELECT id, sku, sapo_variant_id, sapo_sku, stock_quantity
       FROM product_variants`,
    )
    .all<{
      id: string;
      sku: string;
      sapo_variant_id: string | null;
      sapo_sku: string | null;
      stock_quantity: number;
    }>();

  const bySapoId = new Map<string, { id: string; stock: number }>();
  const bySku = new Map<string, { id: string; stock: number }>();

  for (const row of localRows.results ?? []) {
    const entry = { id: row.id, stock: Number(row.stock_quantity ?? 0) };
    if (row.sapo_variant_id?.trim()) {
      bySapoId.set(row.sapo_variant_id.trim(), entry);
    }
    if (row.sapo_sku?.trim()) {
      bySku.set(row.sapo_sku.trim().toUpperCase(), entry);
    }
    if (row.sku?.trim()) {
      bySku.set(row.sku.trim().toUpperCase(), entry);
    }
  }

  let pagesFetched = 0;
  let sapoVariantsSeen = 0;
  const matchedIds = new Set<string>();
  const updates: Array<{ id: string; nextStock: number }> = [];
  let unchanged = 0;

  for (let page = 1; page <= maxPages; page++) {
    const res = await fetcher(
      `https://${cfg.storeDomain}/admin/variants.json?limit=250&page=${page}`,
      { headers: { Authorization: auth, Accept: 'application/json' } },
    );
    if (!res.ok) {
      return {
        ok: false,
        pagesFetched,
        sapoVariantsSeen,
        matchedInD1: matchedIds.size,
        stockUpdated: 0,
        unchanged,
        message: `Sapo /admin/variants.json trang ${page} trả về HTTP ${res.status}.`,
      };
    }

    const data = (await res.json()) as {
      variants?: Array<{
        id?: number | string;
        sku?: string | null;
        inventory_quantity?: number | null;
      }>;
    };
    const variants = data.variants ?? [];
    pagesFetched++;
    sapoVariantsSeen += variants.length;

    for (const v of variants) {
      const sapoId = v.id != null ? String(v.id).trim() : '';
      const sapoSku = (v.sku ?? '').trim().toUpperCase();
      const match = (sapoId ? bySapoId.get(sapoId) : undefined) ?? (sapoSku ? bySku.get(sapoSku) : undefined);
      if (!match || matchedIds.has(match.id)) continue;

      matchedIds.add(match.id);
      const nextStock = Math.max(0, Math.round(Number(v.inventory_quantity ?? 0)));
      if (nextStock !== match.stock) {
        updates.push({ id: match.id, nextStock });
      } else {
        unchanged++;
      }
    }

    if (variants.length < 250) break;
  }

  // Batch-update D1 in chunks of 100 statements
  for (let i = 0; i < updates.length; i += 100) {
    const chunk = updates.slice(i, i + 100);
    await db.batch(
      chunk.map((u) =>
        db
          .prepare('UPDATE product_variants SET stock_quantity = ? WHERE id = ?')
          .bind(u.nextStock, u.id),
      ),
    );
  }

  return {
    ok: true,
    pagesFetched,
    sapoVariantsSeen,
    matchedInD1: matchedIds.size,
    stockUpdated: updates.length,
    unchanged,
    message: `Đã đối soát ${matchedIds.size} biến thể từ Sapo (${pagesFetched} trang): cập nhật ${updates.length} SKU đổi tồn, giữ nguyên ${unchanged} SKU đã khớp.`,
  };
}

/**
 * Pulls inventory levels by SKU list from Sapo (helper for targeted checks).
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
    const res = await fetcher(
      `https://${cfg.storeDomain}/admin/variants.json?limit=250`,
      {
        headers: { Authorization: makeAuthHeader(cfg) },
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

export interface SapoWebhookRegistrationResult {
  ok: boolean;
  skipped?: boolean;
  address: string;
  registered: string[];
  existing: string[];
  failed: Array<{ topic: string; error: string }>;
  message: string;
}

/**
 * Registers real-time inventory & catalog webhooks directly via Sapo Admin API
 * (`POST /admin/webhooks.json`) because Sapo Omni/Web does not expose a Webhook UI form.
 * Idempotent: skips topics already pointing to `targetUrl`.
 */
export async function registerSapoWebhooks(
  targetUrl: string,
  options?: {
    config?: Partial<SapoConfig>;
    fetchImpl?: typeof fetch;
  },
): Promise<SapoWebhookRegistrationResult> {
  const cleanAddress = targetUrl.trim().replace(/\/+$/, '');
  const cfg = await resolveSapoConfig(options?.config);
  if (!cfg) {
    return {
      ok: false,
      skipped: true,
      address: cleanAddress,
      registered: [],
      existing: [],
      failed: [],
      message: 'Chưa cấu hình đầy đủ SAPO_STORE_DOMAIN / SAPO_API_KEY / SAPO_API_SECRET.',
    };
  }

  const fetcher = options?.fetchImpl ?? fetch;
  const auth = makeAuthHeader(cfg);

  const requiredTopics = ['products/create', 'products/update', 'products/delete'];
  const optionalTopics = ['inventory_levels/update'];

  const existingTopics = new Set<string>();
  try {
    const listRes = await fetcher(`https://${cfg.storeDomain}/admin/webhooks.json`, {
      headers: { Authorization: auth, Accept: 'application/json' },
    });
    if (listRes.ok) {
      const data = (await listRes.json()) as {
        webhooks?: Array<{ topic?: string; address?: string }>;
      };
      for (const wh of data.webhooks ?? []) {
        if (
          wh.topic &&
          wh.address &&
          wh.address.trim().replace(/\/+$/, '') === cleanAddress
        ) {
          existingTopics.add(wh.topic.trim().toLowerCase());
        }
      }
    }
  } catch {
    /* proceed to attempt POST registration */
  }

  const registered: string[] = [];
  const existing: string[] = [];
  const failed: Array<{ topic: string; error: string }> = [];

  for (const topic of [...requiredTopics, ...optionalTopics]) {
    if (existingTopics.has(topic)) {
      existing.push(topic);
      continue;
    }
    try {
      const res = await fetcher(`https://${cfg.storeDomain}/admin/webhooks.json`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: auth,
          Accept: 'application/json',
        },
        body: JSON.stringify({
          webhook: {
            topic,
            address: cleanAddress,
            format: 'json',
          },
        }),
      });
      if (res.ok) {
        registered.push(topic);
      } else if (res.status === 422 && optionalTopics.includes(topic)) {
        // Sapo Web handles inventory updates via products/update if inventory_levels/update is unavailable
        continue;
      } else {
        const errText = await res.text().catch(() => '');
        failed.push({
          topic,
          error: `HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ''}`,
        });
      }
    } catch (err) {
      failed.push({
        topic,
        error: err instanceof Error ? err.message : 'Network error',
      });
    }
  }

  const totalActive = registered.length + existing.length;
  const ok = failed.length === 0 && totalActive >= requiredTopics.length;

  return {
    ok,
    address: cleanAddress,
    registered,
    existing,
    failed,
    message: ok
      ? `Đã kích hoạt ${totalActive} Webhook tự động trên Sapo (${[...registered, ...existing].join(', ')}) → ${cleanAddress}`
      : `Đã bật ${totalActive} Webhook, lỗi ${failed.length} sự kiện (${failed.map((f) => `${f.topic}: ${f.error}`).join('; ')}).`,
  };
}
