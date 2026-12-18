import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const GENERATED_DIR = path.join(ROOT_DIR, 'data-import', 'generated');
const DB_NAME = 'phamilash-db';
const WRANGLER_CONFIG = path.join(ROOT_DIR, 'wrangler.toml');
const WRANGLER_BIN = path.join(ROOT_DIR, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
const USE_NODE_WRANGLER = fs.existsSync(WRANGLER_BIN);
const MAX_RETRIES = 2;

const IS_LOCAL = process.argv.includes('--local');
const TARGET_FLAG = IS_LOCAL ? '--local' : '--remote';

function runWrangler(args) {
  return new Promise((resolve, reject) => {
    const cmd = USE_NODE_WRANGLER ? process.execPath : 'npx.cmd';
    const fullArgs = USE_NODE_WRANGLER ? [WRANGLER_BIN, ...args] : ['wrangler', ...args];

    const child = spawn(cmd, fullArgs, {
      cwd: ROOT_DIR,
      shell: !USE_NODE_WRANGLER,
      env: { ...process.env, CI: 'true' },
      stdio: ['ignore', 'pipe', 'pipe'],
    });

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) {
        resolve({ stdout, stderr });
      } else {
        reject(
          new Error(
            `wrangler exit ${code}: ${(stderr || stdout).trim().slice(-500)}`
          )
        );
      }
    });
  });
}

async function runWithRetry(label, args) {
  let lastErr;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await runWrangler(args);
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        console.warn(`[d1-import] Retry ${attempt + 1}/${MAX_RETRIES} for ${label}: ${err.message}`);
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

async function main() {
  if (!fs.existsSync(GENERATED_DIR)) {
    console.error(`[d1-import] Directory not found: ${GENERATED_DIR}`);
    process.exit(1);
  }

  const sqlFiles = fs
    .readdirSync(GENERATED_DIR)
    .filter((name) => /^d1-import-.*\.sql$/i.test(name))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));

  if (sqlFiles.length === 0) {
    console.error(`[d1-import] No d1-import-*.sql files found in ${GENERATED_DIR}`);
    process.exit(1);
  }

  console.log(
    `[d1-import] Applying ${sqlFiles.length} SQL chunks to ${DB_NAME} (${TARGET_FLAG}) using ${USE_NODE_WRANGLER ? 'node wrangler.js' : 'npx.cmd wrangler'}...`
  );

  const startTime = Date.now();
  for (let i = 0; i < sqlFiles.length; i++) {
    const filename = sqlFiles[i];
    const filePath = path.join(GENERATED_DIR, filename);
    const stepStart = Date.now();
    await runWithRetry(filename, [
      'd1',
      'execute',
      DB_NAME,
      TARGET_FLAG,
      `--file=${filePath}`,
      '--config',
      WRANGLER_CONFIG,
    ]);
    const sec = ((Date.now() - stepStart) / 1000).toFixed(1);
    console.log(`[d1-import] (${i + 1}/${sqlFiles.length}) Applied ${filename} (${sec}s)`);
  }

  // Ensure site_settings.feature_flags has enableLocalPickup: true live on D1
  const defaultFeatureFlags = JSON.stringify({
    enableCrossBrandBar: false,
    enableWelcomePopup: true,
    enableLoyaltyWidget: true,
    enableChatWidget: true,
    enableBnplBadge: true,
    enableLocalPickup: true,
    enableTrainingMenu: true,
    enableDigitalTryOn: false,
  });

  const enablePickupSql = `INSERT INTO site_settings (key, value_json) VALUES ('feature_flags', '${defaultFeatureFlags}') ON CONFLICT(key) DO UPDATE SET value_json = json_set(value_json, '$.enableLocalPickup', json('true'));`;

  console.log(`[d1-import] Enabling enableLocalPickup: true in site_settings (feature_flags)...`);
  await runWithRetry('site_settings feature_flags', [
    'd1',
    'execute',
    DB_NAME,
    TARGET_FLAG,
    '--command',
    enablePickupSql,
    '--config',
    WRANGLER_CONFIG,
  ]);

  // Verify final counts
  const verifySql = `SELECT (SELECT COUNT(*) FROM products WHERE status='active') AS active_products, (SELECT COUNT(*) FROM product_variants WHERE is_active=1) AS active_variants, (SELECT COUNT(*) FROM reviews WHERE status='approved') AS approved_reviews, (SELECT value_json FROM site_settings WHERE key='feature_flags') AS feature_flags;`;
  const verifyRes = await runWithRetry('verify counts', [
    'd1',
    'execute',
    DB_NAME,
    TARGET_FLAG,
    '--command',
    verifySql,
    '--config',
    WRANGLER_CONFIG,
  ]);

  const totalSec = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`[d1-import] Completed all ${sqlFiles.length} chunks + feature_flags update in ${totalSec}s.`);
  console.log('[d1-import] Verification output:\n' + verifyRes.stdout.trim());
}

main().catch((err) => {
  console.error('[d1-import] Fatal error:', err);
  process.exit(1);
});
