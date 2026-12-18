import { getWorkerEnv } from '../env';
import { D1Repository } from './d1-repository';
import { MockRepository } from './mock-repository';
import type { CommerceRepository } from './types';

export type DataSourceMode = 'mock' | 'd1';

const mockRepositoryInstance = new MockRepository();

/**
 * Resolves the active CommerceRepository via Adapter Pattern (`DATA_SOURCE=mock | d1`).
 * Automatically binds Cloudflare D1 (local Miniflare SQLite in dev or Cloudflare D1 in prod)
 * when DATA_SOURCE=d1 and DB binding is available.
 */
export async function resolveCommerceRepository(
  overrideSource?: DataSourceMode | string,
): Promise<{ repo: CommerceRepository; mode: DataSourceMode }> {
  const env = await getWorkerEnv();
  const mode = (
    overrideSource ??
    env.DATA_SOURCE ??
    import.meta.env?.DATA_SOURCE ??
    'mock'
  ).toLowerCase();

  if (mode === 'd1' && env.DB) {
    return { repo: new D1Repository(env.DB, env.SESSION), mode: 'd1' };
  }
  return { repo: mockRepositoryInstance, mode: 'mock' };
}

/**
 * Synchronous helper for unit tests or explicit mock fallback.
 */
export function getCommerceRepository(): CommerceRepository {
  return mockRepositoryInstance;
}

export { MockRepository, D1Repository };
export type { CommerceRepository };
