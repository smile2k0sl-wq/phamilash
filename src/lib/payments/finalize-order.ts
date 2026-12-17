import type { CloudflareWorkerEnv } from '../env';
import type { AdminOrder, CommerceRepository } from '../repositories/types';
import {
  sendOrderConfirmationEmail,
  type EmailDispatchResult,
} from './email';

export interface FinalizeOrderResult {
  ok: boolean;
  alreadyProcessed: boolean;
  order: AdminOrder | null;
  email: EmailDispatchResult | null;
}

/**
 * Idempotent payment finalizer shared by Return URL captures AND PayPal/Stripe Webhooks.
 * Guarantees stock is decremented and Resend email is sent AT MOST ONCE per order.
 */
export async function markOrderPaidIdempotent(params: {
  repo: CommerceRepository;
  env: CloudflareWorkerEnv;
  orderId: string;
  paymentIntentId: string;
  siteOrigin: string;
  emailDispatcher?: typeof sendOrderConfirmationEmail;
}): Promise<FinalizeOrderResult> {
  const { transitioned, order } = await params.repo.markOrderPaidAtomic(
    params.orderId,
    params.paymentIntentId,
  );

  if (!order) {
    return { ok: false, alreadyProcessed: false, order: null, email: null };
  }

  if (!transitioned) {
    return { ok: true, alreadyProcessed: true, order, email: null };
  }

  const dispatch = params.emailDispatcher ?? sendOrderConfirmationEmail;
  const email = await dispatch(params.env, order, params.siteOrigin);

  return {
    ok: true,
    alreadyProcessed: false,
    order,
    email,
  };
}
