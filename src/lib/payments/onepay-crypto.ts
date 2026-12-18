/**
 * OnePAY Cryptographic & Payload Adapter Module (ISOLATED SKELETON)
 *
 * IMPORTANT — NO FABRICATED PROTOCOL DETAILS:
 * Because official OnePAY Sandbox API documentation has not yet been received,
 * this module intentionally isolates:
 *   1) Checkout redirect query/payload field mapping
 *   2) Outbound HMAC signature creation (Web Crypto API, Workers-compatible)
 *   3) Inbound IPN signature verification (Web Crypto API, timing-safe)
 *
 * When OnePAY provides the official integration spec & Sandbox credentials,
 * ONLY this single module needs to be updated to match the signed contract spec.
 */

export interface OnePayOrderPayloadInput {
  merchantId: string;
  accessCode: string;
  orderRef: string;
  amountMinor: number;
  currency: 'USD' | 'VND';
  returnUrl: string;
  ipnUrl: string;
  clientIp?: string;
  locale?: 'en' | 'vn';
}

export interface OnePayIpnParsedEvent {
  validFormat: boolean;
  eventId: string;
  orderRef: string;
  amountMinor: number | null;
  currency: 'USD' | 'VND' | null;
  isApproved: boolean;
  gatewayTxnRef: string;
  signatureProvided: string;
}

function timingSafeEqualString(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Computes an uppercase hex HMAC-SHA256 digest using Web Crypto API (Cloudflare Workers compatible).
 *
 * TODO(ONEPAY-SPEC): Confirm with official OnePAY Sandbox documentation whether
 * `ONEPAY_HASH_SECRET` must be decoded from hex bytes or used as UTF-8 bytes.
 */
export async function computeOnePayHmacSha256Hex(
  secret: string,
  canonicalMessage: string,
): Promise<string> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(canonicalMessage));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

/**
 * Builds canonical key=value string sorted lexicographically for signing.
 *
 * TODO(ONEPAY-SPEC): Confirm exact parameter prefix inclusion rules, URL encoding,
 * and delimiter rules from official OnePAY Merchant Integration Guide.
 */
export function buildOnePayCanonicalString(params: Record<string, string>): string {
  return Object.keys(params)
    .filter((k) => k && params[k] !== undefined && params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
}

/**
 * Builds the hosted checkout redirect URL for OnePAY.
 *
 * TODO(ONEPAY-SPEC): Replace placeholder parameter keys below with exact parameter
 * names & amount multiplier rules from official OnePAY Sandbox documentation.
 * Do NOT enable `ONEPAY_ENABLED=true` until these fields are verified against Sandbox.
 */
export async function buildSignedOnePayRedirectUrl(
  baseUrl: string,
  hashSecret: string,
  input: OnePayOrderPayloadInput,
): Promise<string> {
  // TODO(ONEPAY-SPEC): Map to official OnePAY field names once Sandbox guide is delivered.
  const unsignedParams: Record<string, string> = {
    merchant_id: input.merchantId,
    access_code: input.accessCode,
    order_ref: input.orderRef,
    amount_minor: String(Math.max(0, Math.round(input.amountMinor))),
    currency: input.currency,
    return_url: input.returnUrl,
    ipn_url: input.ipnUrl,
    locale: input.locale ?? 'en',
  };
  if (input.clientIp) {
    unsignedParams.client_ip = input.clientIp;
  }

  const canonical = buildOnePayCanonicalString(unsignedParams);
  const signature = await computeOnePayHmacSha256Hex(hashSecret, canonical);

  const search = new URLSearchParams({
    ...unsignedParams,
    // TODO(ONEPAY-SPEC): Update signature parameter name per official OnePAY docs.
    secure_hash: signature,
  });

  const cleanBase = baseUrl.trim().replace(/\?+$/, '');
  return `${cleanBase}?${search.toString()}`;
}

/**
 * Extracts normalized fields from an inbound OnePAY IPN query/body map.
 *
 * TODO(ONEPAY-SPEC): Replace placeholder field names and approved response code
 * matching with exact values from the official OnePAY Sandbox documentation.
 */
export function parseOnePayIpnParams(
  params: Record<string, string>,
): OnePayIpnParsedEvent {
  // TODO(ONEPAY-SPEC): Map exact field names & response code per official OnePAY IPN guide.
  const orderRef = (params.order_ref ?? '').trim();
  const gatewayTxnRef = (params.transaction_no ?? params.txn_ref ?? '').trim();
  const signatureProvided = (params.secure_hash ?? '').trim();
  const rawAmount = params.amount_minor ?? '';
  const parsedAmount = rawAmount !== '' && Number.isFinite(Number(rawAmount))
    ? Math.round(Number(rawAmount))
    : null;
  const rawCurr = (params.currency ?? '').trim().toUpperCase();
  const currency: 'USD' | 'VND' | null =
    rawCurr === 'USD' || rawCurr === 'VND' ? rawCurr : null;
  const statusCode = (params.response_code ?? '').trim();

  return {
    validFormat: Boolean(orderRef && signatureProvided && parsedAmount !== null),
    eventId: gatewayTxnRef || (orderRef ? `onepay_${orderRef}_${statusCode || 'evt'}` : ''),
    orderRef,
    amountMinor: parsedAmount,
    currency,
    // TODO(ONEPAY-SPEC): Confirm exact success status code from OnePAY docs (never assume!).
    isApproved: false,
    gatewayTxnRef: gatewayTxnRef || orderRef,
    signatureProvided,
  };
}

/**
 * Verifies inbound OnePAY IPN cryptographic signature using Web Crypto API.
 *
 * FAIL-CLOSED BY DESIGN:
 * Always returns `false` when secret or signature is missing, or when signature
 * does not match the canonical HMAC-SHA256 digest in constant time.
 *
 * TODO(ONEPAY-SPEC): Confirm signature key exclusion list, encoding, and hex secret
 * handling once official OnePAY Sandbox documentation is available.
 */
export async function verifyOnePayIpnSignature(
  params: Record<string, string>,
  hashSecret: string | undefined,
): Promise<boolean> {
  const secret = (hashSecret ?? '').trim();
  if (!secret) return false;

  const provided = (params.secure_hash ?? '').trim().toUpperCase();
  if (!provided) return false;

  const filtered: Record<string, string> = {};
  for (const [k, v] of Object.entries(params)) {
    if (k === 'secure_hash' || k === 'secure_hash_type') continue;
    filtered[k] = v;
  }

  const canonical = buildOnePayCanonicalString(filtered);
  const expected = await computeOnePayHmacSha256Hex(secret, canonical);
  return timingSafeEqualString(provided, expected);
}
