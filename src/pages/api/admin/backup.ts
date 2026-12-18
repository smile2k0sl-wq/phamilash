import type { APIRoute } from 'astro';
import { exportD1BackupSnapshot } from '../../../lib/maintenance/cleanup';

export const GET: APIRoute = async () => {
  const snapshot = await exportD1BackupSnapshot();
  const dateStamp = snapshot.exportedAt.slice(0, 10);

  return new Response(JSON.stringify(snapshot, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="phamilash-d1-backup-${dateStamp}.json"`,
      'Cache-Control': 'no-store',
    },
  });
};
