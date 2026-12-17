import type { APIRoute } from 'astro';
import { getWorkerEnv } from '../../../lib/env';

const ALLOWED_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
  'image/gif',
]);
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

export const POST: APIRoute = async ({ request }) => {
  try {
    const env = await getWorkerEnv();
    if (!env.MEDIA_BUCKET) {
      return new Response(
        JSON.stringify({ ok: false, error: 'R2 MEDIA_BUCKET binding unavailable.' }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') ?? 'products').replace(/[^a-z0-9-_]/gi, '');

    if (!(file instanceof File)) {
      return new Response(
        JSON.stringify({ ok: false, error: 'No image file provided.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return new Response(
        JSON.stringify({
          ok: false,
          error: 'Unsupported file type. Upload JPG, PNG, WebP, or AVIF.',
        }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    if (file.size > MAX_BYTES) {
      return new Response(
        JSON.stringify({ ok: false, error: 'File exceeds 5MB size limit.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }

    const safeName = file.name
      .toLowerCase()
      .replace(/[^a-z0-9.-]+/g, '-')
      .replace(/^-|-$/g, '');
    const key = `${folder || 'products'}/${Date.now()}-${safeName}`;
    const bytes = await file.arrayBuffer();

    await env.MEDIA_BUCKET.put(key, bytes, {
      httpMetadata: {
        contentType: file.type,
      },
    });

    return new Response(
      JSON.stringify({
        ok: true,
        key,
        url: `/api/media/${key}`,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Upload failed.',
      }),
      { status: 500, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
