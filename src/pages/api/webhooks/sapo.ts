import type { APIRoute } from 'astro';
import { invalidateCatalogCache } from '../../../lib/cache/catalog-cache';
import { getWorkerEnv } from '../../../lib/env';
import {
  syncSapoInventoryLevel,
  syncSapoProductDelete,
  syncSapoProductUpsert,
  type SapoIncomingProduct,
} from '../../../lib/sapo/catalog-sync';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function verifySapoHmac(
  rawBody: string,
  headerValue: string | null,
  secret: string,
): Promise<boolean> {
  const provided = (headerValue ?? '').trim();
  if (!provided) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sigBuffer = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const bytes = new Uint8Array(sigBuffer);

  let binary = '';
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i];
    binary += String.fromCharCode(byte);
    hex += byte.toString(16).padStart(2, '0');
  }
  const base64 = btoa(binary);

  return (
    timingSafeEqualString(provided, base64) ||
    timingSafeEqualString(provided.toLowerCase(), hex)
  );
}

function extractVariantIds(payload: Record<string, unknown>): Array<string | number> {
  const ids: Array<string | number> = [];

  if (Array.isArray(payload.variant_ids)) {
    for (const id of payload.variant_ids) {
      if (typeof id === 'string' || typeof id === 'number') {
        ids.push(id);
      }
    }
  }

  if (Array.isArray(payload.variants)) {
    for (const item of payload.variants) {
      if (item && typeof item === 'object') {
        const rec = item as Record<string, unknown>;
        const raw = rec.id ?? rec.variant_id;
        if (typeof raw === 'string' || typeof raw === 'number') {
          ids.push(raw);
        }
      }
    }
  }

  return ids;
}

export const POST: APIRoute = async ({ request }) => {
  const rawBody = await request.text();
  const env = await getWorkerEnv();
  const secret = (env.SAPO_WEBHOOK_SECRET || env.SAPO_API_SECRET || '').trim();
  const topic = (
    request.headers.get('x-sapo-topic') ??
    request.headers.get('x-bizweb-topic') ??
    ''
  )
    .trim()
    .toLowerCase();
  const hmacHeader =
    request.headers.get('x-sapo-hmac-sha256') ??
    request.headers.get('x-bizweb-hmac-sha256');

  let signatureVerified = false;
  if (secret) {
    signatureVerified = await verifySapoHmac(rawBody, hmacHeader, secret);
    if (!signatureVerified) {
      return json(
        {
          ok: false,
          error: 'Invalid Sapo webhook HMAC-SHA256 signature.',
        },
        401,
      );
    }
  }

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = rawBody ? JSON.parse(rawBody) : {};
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ ok: false, error: 'Webhook JSON payload must be an object.' }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, error: 'Malformed JSON body.' }, 400);
  }

  try {
    switch (topic) {
      case 'products/delete': {
        const rawProd =
          payload.product && typeof payload.product === 'object'
            ? (payload.product as Record<string, unknown>)
            : payload;
        const sapoProductId =
          typeof rawProd.id === 'string' || typeof rawProd.id === 'number'
            ? rawProd.id
            : typeof rawProd.product_id === 'string' ||
                typeof rawProd.product_id === 'number'
              ? rawProd.product_id
              : null;
        const sapoVariantIds = extractVariantIds(rawProd);

        const result = await syncSapoProductDelete({
          sapoProductId,
          sapoVariantIds,
        });
        if (result.deletedVariants > 0 || result.deletedProducts > 0 || result.draftedProducts > 0) {
          await invalidateCatalogCache(env.SESSION, ['products']);
        }

        return json({
          topic,
          signatureVerified,
          ...result,
        });
      }

      case 'products/create':
      case 'products/update': {
        const incoming = (
          payload.product && typeof payload.product === 'object'
            ? payload.product
            : payload
        ) as SapoIncomingProduct;

        const result = await syncSapoProductUpsert(incoming);
        // Only bust 3-tier storefront catalog cache if a product crossed in-stock <-> out-of-stock
        // (checkout always verifies live stock directly from D1, preventing cache thrashing from Shopee/TikTok ticks)
        if (result.stockBoundaryChanged) {
          await invalidateCatalogCache(env.SESSION, ['products']);
        }

        return json({
          topic,
          signatureVerified,
          ...result,
        });
      }

      case 'inventory_levels/update': {
        const rawVariantId =
          payload.variant_id ?? payload.inventory_item_id ?? payload.id ?? null;
        const sapoVariantId =
          typeof rawVariantId === 'string' || typeof rawVariantId === 'number'
            ? rawVariantId
            : null;
        const sapoSku =
          typeof payload.sku === 'string' && payload.sku.trim()
            ? payload.sku.trim()
            : null;
        const available = Number(
          payload.available ?? payload.inventory_quantity ?? 0,
        );

        const result = await syncSapoInventoryLevel({
          sapoVariantId,
          sapoSku,
          available,
        });
        if (result.stockBoundaryChanged) {
          await invalidateCatalogCache(env.SESSION, ['products']);
        }

        return json({
          topic,
          signatureVerified,
          action: 'inventory_updated',
          ...result,
        });
      }

      default:
        return json({
          ok: true,
          ignored: true,
          topic: topic || 'unknown',
          signatureVerified,
        });
    }
  } catch (err) {
    return json(
      {
        ok: false,
        topic,
        error: err instanceof Error ? err.message : 'Sapo webhook processing failed.',
      },
      500,
    );
  }
};
