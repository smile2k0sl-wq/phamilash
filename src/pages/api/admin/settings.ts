import type { APIRoute } from 'astro';
import { resolveCommerceRepository } from '../../../lib/repositories';
import type { StoreSiteSettings } from '../../../lib/site-settings';

export const PUT: APIRoute = async ({ request }) => {
  try {
    const body = (await request.json()) as Partial<StoreSiteSettings>;
    const { repo } = await resolveCommerceRepository();
    const settings = await repo.updateSiteSettings(body);
    return new Response(JSON.stringify({ ok: true, settings }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to save settings.',
      }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }
};
