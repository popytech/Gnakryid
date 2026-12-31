/** API de gestion du serveur d'identité (application machine à machine). */
import { base } from './auth';

let cached: { token: string; until: number } | null = null;
const endpoint = () => process.env.LOGTO_INTERNAL_URL ?? process.env.OIDC_ISSUER!.replace(/\/oidc\/?$/, '');

async function accessToken() {
  if (cached && cached.until > Date.now()) return cached.token;
  const res = await fetch(`${endpoint()}/oidc/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${process.env.LOGTO_M2M_ID}:${process.env.LOGTO_M2M_SECRET}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials', resource: 'https://default.logto.app/api', scope: 'all' }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Jeton de gestion refusé (${res.status})`);
  const body = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: body.access_token, until: Date.now() + (body.expires_in - 60) * 1000 };
  return body.access_token;
}

export async function manage<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${endpoint()}/api${path}`, {
    method,
    headers: { authorization: `Bearer ${await accessToken()}`, ...(body ? { 'content-type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`Serveur d’identité : ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (res.status === 204 ? null : res.json().catch(() => null)) as T;
}

export const passkeyUrl = () => `${endpoint()}/account/passkey/add?redirect=${encodeURIComponent(`${base()}/compte`)}`;
