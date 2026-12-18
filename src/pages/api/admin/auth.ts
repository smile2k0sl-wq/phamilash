import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import {
  buildAdminSessionCookie,
  buildClearAdminCookie,
  createAdminSessionToken,
  verifyAdminPasscode,
} from '../../../lib/security/admin-auth';
import {
  checkRateLimit,
  getClientIp,
  rateLimitExceededResponse,
} from '../../../lib/security/rate-limit';

function json(body: unknown, status: number, cookie?: string): Response {
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (cookie) headers.append('Set-Cookie', cookie);
  return new Response(JSON.stringify(body), { status, headers });
}

export const POST: APIRoute = async ({ request, url }) => {
  const rl = checkRateLimit({
    key: `admin-auth:${getClientIp(request)}`,
    limit: 8,
    windowSeconds: 300,
  });
  if (!rl.allowed) {
    return rateLimitExceededResponse(rl.retryAfterSeconds);
  }

  const env = await getWorkerEnv();
  const expected = env.ADMIN_ACCESS_PASSCODE?.trim();
  if (!expected) {
    return json({ ok: false, error: 'ADMIN_ACCESS_PASSCODE is not configured.' }, 503);
  }

  let passcode = '';
  try {
    const body = (await request.json()) as { passcode?: string };
    passcode = typeof body.passcode === 'string' ? body.passcode : '';
  } catch {
    passcode = '';
  }

  if (!(await verifyAdminPasscode(passcode.trim(), expected))) {
    return json({ ok: false, error: 'Mật khẩu quản trị không đúng.' }, 401);
  }

  const token = await createAdminSessionToken(expected);
  return json(
    { ok: true },
    200,
    buildAdminSessionCookie(token, url.protocol === 'https:'),
  );
};

export const DELETE: APIRoute = async ({ url }) =>
  json({ ok: true }, 200, buildClearAdminCookie(url.protocol === 'https:'));
