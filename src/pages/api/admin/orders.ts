import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { AdminOrder } from '../../../lib/repositories/types';

export const PATCH: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      orderId?: string;
      fulfillmentStatus?: AdminOrder['fulfillmentStatus'];
      paymentStatus?: AdminOrder['paymentStatus'];
      trackingNumber?: string | null;
    };
    if (!body.orderId) {
      return new Response(
        JSON.stringify({ ok: false, error: 'orderId is required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const { repo } = await resolveCommerceRepository();
    const order = await repo.updateOrderFulfillment(body.orderId, {
      fulfillmentStatus: body.fulfillmentStatus,
      paymentStatus: body.paymentStatus,
      trackingNumber: body.trackingNumber,
    });

    if (!order) {
      return new Response(
        JSON.stringify({ ok: false, error: 'Order not found.' }),
        { status: 404, headers: { 'Content-Type': 'application/json' } },
      );
    }

    return new Response(JSON.stringify({ ok: true, order }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Failed to update order.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
