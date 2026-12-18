import type { APIRoute } from 'astro';
import {
  getMaintenanceHealth,
  runD1MaintenanceCleanup,
} from '../../../lib/maintenance/cleanup';

export const GET: APIRoute = async () => {
  const health = await getMaintenanceHealth();
  return new Response(JSON.stringify({ ok: true, health }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};

export const POST: APIRoute = async () => {
  const cleanup = await runD1MaintenanceCleanup();
  const health = await getMaintenanceHealth();
  return new Response(JSON.stringify({ ok: true, cleanup, health }), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
};
