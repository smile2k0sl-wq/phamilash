import type { APIRoute } from 'astro';
import { desc, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import * as schema from '../../../db/schema';
import { getWorkerEnv } from '../../../lib/env';

export const GET: APIRoute = async () => {
  const { DB: d1 } = await getWorkerEnv();
  if (!d1) {
    return new Response(
      JSON.stringify({
        coupons: [],
        newsletterSubscribers: [],
        backInStock: [],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const db = drizzle(d1, { schema });
  const [couponRows, newsletterRows, bisRows] = await Promise.all([
    db.select().from(schema.coupons),
    db
      .select()
      .from(schema.newsletterSubscribers)
      .orderBy(desc(schema.newsletterSubscribers.createdAt))
      .limit(100),
    db
      .select()
      .from(schema.backInStockSubscriptions)
      .orderBy(desc(schema.backInStockSubscriptions.createdAt))
      .limit(100),
  ]);

  return new Response(
    JSON.stringify({
      coupons: couponRows,
      newsletterSubscribers: newsletterRows,
      backInStock: bisRows,
    }),
    {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    },
  );
};

export const POST: APIRoute = async ({ request }) => {
  const { DB: d1 } = await getWorkerEnv();
  if (!d1) {
    return new Response(JSON.stringify({ error: 'D1 binding unavailable.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  try {
    const body = (await request.json()) as {
      code?: string;
      discountType?: 'percent' | 'fixed';
      discountValue?: number;
      minOrderCents?: number;
    };
    const code = (body.code ?? '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (!code || code.length < 3) {
      return new Response(
        JSON.stringify({ error: 'Mã giảm giá cần ít nhất 3 ký tự (chữ/số không dấu).' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    const discountType = body.discountType === 'fixed' ? 'fixed' : 'percent';
    const discountValue = Math.max(1, Math.round(Number(body.discountValue ?? 10)));
    const minOrderCents = Math.max(0, Math.round(Number(body.minOrderCents ?? 0)));

    const db = drizzle(d1, { schema });
    const id = `cpn-${crypto.randomUUID().slice(0, 8)}`;
    await db.insert(schema.coupons).values({
      id,
      code,
      discountType,
      discountValue,
      minOrderCents,
      usedCount: 0,
      isActive: true,
    });

    return new Response(JSON.stringify({ ok: true, id, code }), {
      status: 201,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : 'Không thể tạo mã giảm giá.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};

export const PUT: APIRoute = async ({ request }) => {
  const { DB: d1 } = await getWorkerEnv();
  if (!d1) {
    return new Response(JSON.stringify({ error: 'D1 binding unavailable.' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const body = (await request.json()) as { id?: string; isActive?: boolean };
  if (!body.id) {
    return new Response(JSON.stringify({ error: 'Thiếu ID mã giảm giá.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = drizzle(d1, { schema });
  await db
    .update(schema.coupons)
    .set({ isActive: Boolean(body.isActive) })
    .where(eq(schema.coupons.id, body.id));

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const DELETE: APIRoute = async ({ url }) => {
  const { DB: d1 } = await getWorkerEnv();
  const id = url.searchParams.get('id');
  if (!d1 || !id) {
    return new Response(JSON.stringify({ error: 'Thiếu ID mã giảm giá.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const db = drizzle(d1, { schema });
  await db.delete(schema.coupons).where(eq(schema.coupons.id, id));
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
