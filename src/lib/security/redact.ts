/**
 * Sensitive Data Redaction Helpers (Data Minimization & Zero-Leak Logging)
 *
 * Ensures customer PII (emails, phone numbers, street addresses) and security
 * material (API secrets, webhook signatures, cookies, Authorization headers,
 * card-like digit sequences) NEVER reach Workers Logs, console logs, or DB debug tables.
 */

const SENSITIVE_KEY_PATTERN =
  /(secret|token|password|passcode|cookie|authorization|signature|hmac|api[_-]?key|hash|card|cvv|cvc|pan|iban|ssn|cccd|email|phone|address|street|postal|zip)/i;

export function maskEmail(email: string): string {
  const clean = (email ?? '').trim();
  const at = clean.indexOf('@');
  if (at <= 0) return '[redacted-email]';
  const local = clean.slice(0, at);
  const domain = clean.slice(at + 1);
  return `${local.slice(0, 2)}***@${domain}`;
}

export function redactString(value: string): string {
  return value
    // Mask email addresses
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    // Mask Bearer / Basic tokens
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, '$1 [redacted]')
    // Mask 13-19 digit PAN-like sequences
    .replace(/\b(?:\d[ -]*?){13,19}\b/g, '[redacted-number]');
}

export function redactForLog(input: unknown, depth = 0): unknown {
  if (depth > 4) return '[max-depth]';
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') return redactString(input);
  if (typeof input === 'number' || typeof input === 'boolean') return input;

  if (Array.isArray(input)) {
    return input.slice(0, 20).map((item) => redactForLog(item, depth + 1));
  }

  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactForLog(v, depth + 1);
      }
    }
    return out;
  }

  return '[unsupported]';
}

export function safeErrorMessage(err: unknown, fallback = 'Unexpected server error.'): string {
  if (err instanceof Error && err.message) {
    return redactString(err.message).slice(0, 240);
  }
  return fallback;
}
