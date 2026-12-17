import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';

export const PATCH: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as {
      reviewId?: string;
      status?: 'pending' | 'approved';
    };
    if (!body.reviewId || (body.status !== 'pending' && body.status !== 'approved')) {
      return new Response(
        JSON.stringify({ ok: false, error: 'reviewId and valid status required.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    const { repo } = await resolveCommerceRepository();
    await repo.updateReviewStatus(body.reviewId, body.status);
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(
      JSON.stringify({ ok: false, error: 'Unable to update review.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const DELETE: APIRoute = async ({ url }) => {
  const id = url.searchParams.get('id');
  if (!id) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Missing review id.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
  const { repo } = await resolveCommerceRepository();
  await repo.deleteReview(id);
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
