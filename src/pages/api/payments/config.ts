import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';
import { isPayPalConfigured, isStripeConfigured } from '../../../lib/payments';

export const GET: APIRoute = async () => {
  const env = await getWorkerEnv();
  const paypalReady = isPayPalConfigured(env);
  const stripeReady = isStripeConfigured(env);
  const resendReady = Boolean(env.RESEND_API_KEY?.trim());

  return new Response(
    JSON.stringify({
      paypal: {
        configured: paypalReady,
        mode: paypalReady ? (env.PAYPAL_ENV ?? 'sandbox') : 'local_sandbox_simulator',
      },
      stripe: {
        configured: stripeReady,
        mode: stripeReady
          ? env.STRIPE_SECRET_KEY?.startsWith('sk_live_')
            ? 'live'
            : 'sandbox'
          : 'local_sandbox_simulator',
      },
      resend: {
        configured: resendReady,
        mode: resendReady ? 'resend' : 'local_preview',
      },
      chargedCurrency: 'USD',
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    },
  );
};
