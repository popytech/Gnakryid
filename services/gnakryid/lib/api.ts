import { safeEqual, sha256 } from './crypto';
import { one } from './db';

export interface ApiClient { id: string; product: string; scopes: string[] }

/** Clé `gid_<produit>_<secret>` ; seule son empreinte est en base. */
export async function apiClient(request: Request, scope = 'verifications'): Promise<ApiClient | null> {
  const m = /^Bearer (gid_([a-z0-9-]+)_[A-Za-z0-9_-]{32,})$/.exec(request.headers.get('authorization') ?? '');
  if (!m) return null;
  const c = await one('SELECT id, product, scopes, key_hash FROM api_clients WHERE product=$1 AND revoked_at IS NULL', [m[2]]);
  return c && safeEqual(c.key_hash, sha256(m[1])) && c.scopes.includes(scope) ? c : null;
}
export const fail = (status: number, code: string, message: string) => Response.json({ error: { code, message } }, { status });
