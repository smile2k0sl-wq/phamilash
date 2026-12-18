export const ADMIN_SESSION_COOKIE = '__phamilash_admin_session';

const encoder = new TextEncoder();

function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function sha256Hex(value: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function hmacHex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

export async function verifyAdminPasscode(
  input: string,
  expected: string,
): Promise<boolean> {
  if (!expected) return false;
  const [a, b] = await Promise.all([sha256Hex(input ?? ''), sha256Hex(expected)]);
  return constantTimeEqual(a, b);
}

export async function createAdminSessionToken(
  passcode: string,
  ttlMs = 24 * 3600 * 1000,
): Promise<string> {
  const expiresAt = Date.now() + ttlMs;
  const signature = await hmacHex(passcode, `admin-session:${expiresAt}`);
  return `${expiresAt}.${signature}`;
}

export async function verifyAdminSessionToken(
  token: string | null | undefined,
  passcode: string,
): Promise<boolean> {
  if (!token || !passcode) return false;
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [expiresRaw, signature] = parts;
  if (!/^\d+$/.test(expiresRaw) || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const expiresAt = Number(expiresRaw);
  if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;
  const expected = await hmacHex(passcode, `admin-session:${expiresAt}`);
  return constantTimeEqual(expected, signature);
}

export function parseCookieHeader(
  cookieHeader: string | null,
  name: string,
): string | null {
  if (!cookieHeader) return null;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    if (part.slice(0, idx).trim() === name) {
      return part.slice(idx + 1).trim() || null;
    }
  }
  return null;
}

export function buildAdminSessionCookie(token: string, isHttps: boolean): string {
  return `${ADMIN_SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=86400${isHttps ? '; Secure' : ''}`;
}

export function buildClearAdminCookie(isHttps: boolean): string {
  return `${ADMIN_SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${isHttps ? '; Secure' : ''}`;
}
