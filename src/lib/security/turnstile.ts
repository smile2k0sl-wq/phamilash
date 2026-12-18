import { getWorkerEnv } from '../env';

export interface TurnstileVerificationResult {
  ok: boolean;
  mode: 'verified' | 'bypass-unconfigured' | 'rejected';
  error?: string;
}

/**
 * Checks hidden honeypot fields that legitimate users leave blank while bots auto-fill.
 */
export function isHoneypotTriggered(body: Record<string, unknown>): boolean {
  const trap = body.website ?? body.hp_field;
  return typeof trap === 'string' && trap.trim().length > 0;
}

/**
 * Verifies a Cloudflare Turnstile response token server-side.
 * Safely bypasses when TURNSTILE_SECRET_KEY is not configured yet (local/staging),
 * and strictly enforces Cloudflare siteverify once configured in production.
 */
export async function verifyTurnstileToken(params: {
  token?: string | null;
  remoteIp?: string | null;
  secretKey?: string | null;
  fetchImpl?: typeof fetch;
}): Promise<TurnstileVerificationResult> {
  const env = params.secretKey !== undefined ? null : await getWorkerEnv();
  const secret = (params.secretKey ?? env?.TURNSTILE_SECRET_KEY ?? '').trim();

  if (!secret) {
    return { ok: true, mode: 'bypass-unconfigured' };
  }

  const token = (params.token ?? '').trim();
  if (!token) {
    return {
      ok: false,
      mode: 'rejected',
      error: 'Please complete the human verification check and try again.',
    };
  }

  try {
    const body = new URLSearchParams();
    body.set('secret', secret);
    body.set('response', token);
    if (params.remoteIp) {
      body.set('remoteip', params.remoteIp);
    }

    const fetcher = params.fetchImpl ?? fetch;
    const res = await fetcher(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body.toString(),
      },
    );

    if (!res.ok) {
      return {
        ok: false,
        mode: 'rejected',
        error: 'Human verification service returned an error. Please retry.',
      };
    }

    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data.success === true) {
      return { ok: true, mode: 'verified' };
    }
    return {
      ok: false,
      mode: 'rejected',
      error: 'Verification expired or invalid. Please retry.',
    };
  } catch {
    return {
      ok: false,
      mode: 'rejected',
      error: 'Unable to verify request right now. Please try again.',
    };
  }
}
