import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const MANIFEST_PATH = path.join(ROOT_DIR, 'data-import', 'generated', 'r2-manifest.json');
const CHECKPOINT_PATH = path.join(ROOT_DIR, 'data-import', 'generated', 'r2-uploaded.json');
const BUCKET_NAME = 'phamilash-media';
const CONCURRENCY = Number(process.env.R2_CONCURRENCY || 12);
const MAX_RETRIES = 2;

const WRANGLER_BIN = path.join(ROOT_DIR, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const USE_NODE_WRANGLER = fs.existsSync(WRANGLER_BIN);

function loadCheckpoint() {
  if (!fs.existsSync(CHECKPOINT_PATH)) return new Set();
  try {
    const data = JSON.parse(fs.readFileSync(CHECKPOINT_PATH, 'utf8'));
    if (Array.isArray(data)) return new Set(data);
    if (Array.isArray(data.uploaded)) return new Set(data.uploaded);
  } catch {
    // ignore corrupt checkpoint
  }
  return new Set();
}

function saveCheckpoint(uploadedSet) {
  const sorted = Array.from(uploadedSet).sort();
  fs.writeFileSync(
    CHECKPOINT_PATH,
    JSON.stringify({ updatedAt: new Date().toISOString(), count: sorted.length, uploaded: sorted }, null, 2),
    'utf8'
  );
}

function uploadOne(item) {
  return new Promise((resolve, reject) => {
    const r2Key = String(item.r2Key).replace(/^\/+/, '');
    const localPath = path.isAbsolute(item.localPath)
      ? item.localPath
      : path.resolve(ROOT_DIR, item.localPath);

    if (!fs.existsSync(localPath)) {
      reject(new Error(`Missing local file: ${localPath}`));
      return;
    }

    const lower = r2Key.toLowerCase();
    const contentType = lower.endsWith('.webp')
      ? 'image/webp'
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.jpg') || lower.endsWith('.jpeg')
          ? 'image/jpeg'
          : 'application/octet-stream';

    const args = [
      'r2',
      'object',
      'put',
      `${BUCKET_NAME}/${r2Key}`,
      '--file',
      localPath,
      '--content-type',
      contentType,
      '--remote',
    ];

    const cmd = USE_NODE_WRANGLER ? process.execPath : 'npx.cmd';
    const fullArgs = USE_NODE_WRANGLER ? [WRANGLER_BIN, ...args] : ['wrangler', ...args];

    const child = spawn(cmd, fullArgs, {
      cwd: ROOT_DIR,
      shell: !USE_NODE_WRANGLER,
      env: { ...process.env, CI: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stderr = '';
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`wrangler exit ${code} for ${r2Key}: ${stderr.trim().slice(-300)}`));
      }
    });
  });
}

async function uploadWithRetry(item) {
  let lastErr;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      await uploadOne(item);
      return;
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    console.error(`Manifest not found: ${MANIFEST_PATH}`);
    process.exit(1);
  }

  const rawManifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  const items = Array.isArray(rawManifest) ? rawManifest : rawManifest.items || rawManifest.images || [];
  const uploaded = loadCheckpoint();

  const pending = items.filter((item) => !uploaded.has(String(item.r2Key).replace(/^\/+/, '')));
  console.log(
    `[r2-upload] Total manifest items: ${items.length} | Already uploaded: ${uploaded.size} | Pending: ${pending.length} | Concurrency: ${CONCURRENCY} | Runner: ${USE_NODE_WRANGLER ? 'node wrangler.js' : 'npx.cmd wrangler'}`
  );

  if (pending.length === 0) {
    console.log('[r2-upload] All images already uploaded. Nothing to do.');
    return;
  }

  let index = 0;
  let completed = 0;
  let failed = [];
  const startTime = Date.now();

  async function worker() {
    while (true) {
      const currentIdx = index++;
      if (currentIdx >= pending.length) break;
      const item = pending[currentIdx];
      const r2Key = String(item.r2Key).replace(/^\/+/, '');
      try {
        await uploadWithRetry(item);
        uploaded.add(r2Key);
        completed++;
        if (completed % 50 === 0 || completed === pending.length) {
          saveCheckpoint(uploaded);
          const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
          console.log(`[r2-upload] Progress: ${completed}/${pending.length} uploaded (${elapsed}s)`);
        }
      } catch (err) {
        failed.push({ r2Key, error: err.message });
        console.error(`[r2-upload] FAILED: ${r2Key} -> ${err.message}`);
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, pending.length) }, () => worker());
  await Promise.all(workers);

  saveCheckpoint(uploaded);
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(
    `[r2-upload] Finished in ${elapsed}s | Uploaded this run: ${completed} | Total uploaded: ${uploaded.size}/${items.length} | Failed: ${failed.length}`
  );

  if (failed.length > 0) {
    console.error('[r2-upload] Failed keys:', JSON.stringify(failed.slice(0, 10), null, 2));
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[r2-upload] Fatal error:', err);
  process.exit(1);
});
