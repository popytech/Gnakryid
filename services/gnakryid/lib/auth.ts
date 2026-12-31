/** Connexion par OpenID Connect (code + PKCE) avec openid-client : rien de codé à la main. */
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import * as oidc from 'openid-client';
import { EncryptJWT, jwtDecrypt } from 'jose';
import { sha256, token } from './crypto';
import { one, pool } from './db';

export const base = () => process.env.APP_URL ?? 'http://localhost:3400';
const secure = () => base().startsWith('https:');
const key = () => Buffer.from(sha256(process.env.SESSION_SECRET!), 'hex');

let config: Promise<oidc.Configuration> | null = null;
export function oidcConfig() {
  config ??= oidc.discovery(new URL(process.env.OIDC_ISSUER!), process.env.OIDC_CLIENT_ID!, process.env.OIDC_CLIENT_SECRET, undefined,
    // HTTP toléré uniquement vers un serveur d'identité sur cette machine (tests).
    /^http:\/\/localhost[:/]/.test(process.env.OIDC_ISSUER!) ? { execute: [oidc.allowInsecureRequests] } : undefined);
  config.catch(() => (config = null));
  return config;
}

export async function startLogin(next: string, extra: Record<string, string> = {}) {
  const verifier = oidc.randomPKCECodeVerifier();
  const state = oidc.randomState(), nonce = oidc.randomNonce();
  const url = oidc.buildAuthorizationUrl(await oidcConfig(), {
    redirect_uri: `${base()}/auth/callback`, scope: 'openid profile email phone offline_access', prompt: 'consent',
    code_challenge: await oidc.calculatePKCECodeChallenge(verifier), code_challenge_method: 'S256', state, nonce, ...extra,
  });
  const tx = await new EncryptJWT({ verifier, state, nonce, next }).setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).setExpirationTime('10m').encrypt(key());
  return { url, tx };
}

export async function finishLogin(currentUrl: URL, tx: string, device: string) {
  const { payload } = await jwtDecrypt<{ verifier: string; state: string; nonce: string; next: string }>(tx, key());
  const tokens = await oidc.authorizationCodeGrant(await oidcConfig(), currentUrl, {
    pkceCodeVerifier: payload.verifier, expectedState: payload.state, expectedNonce: payload.nonce, idTokenExpected: true,
  });
  const claims = tokens.claims()!;
  const info = await oidc.fetchUserInfo(await oidcConfig(), tokens.access_token, claims.sub);
  const email = info.email_verified ? String(info.email).toLowerCase() : null;
  const phone = info.phone_number_verified ? `+${String(info.phone_number).replace(/\D/g, '')}` : null;
  await pool.query(
    `INSERT INTO users (id,email,phone,name,email_verified_at,phone_verified_at)
     VALUES ($1,$2::text,$3::text,$4,CASE WHEN $2::text IS NULL THEN NULL ELSE now() END,CASE WHEN $3::text IS NULL THEN NULL ELSE now() END)
     ON CONFLICT (id) DO UPDATE SET email=$2, phone=$3, name=COALESCE($4,users.name),
       email_verified_at=EXCLUDED.email_verified_at, phone_verified_at=EXCLUDED.phone_verified_at`,
    [claims.sub, email, phone, info.name ?? null]);
  await pool.query('UPDATE users SET deactivated_at=NULL WHERE id=$1', [claims.sub]); // reconnexion : le compte est réactivé
  const sid = token(32);
  await pool.query(`INSERT INTO sessions (id,user_id,device,expires_at) VALUES ($1,$2,$3,now()+interval '12 hours')`, [sha256(sid), claims.sub, device.slice(0, 200)]);
  const amr = Array.isArray(claims.amr) ? (claims.amr as string[]) : [];
  const session = await new EncryptJWT({ sid, idToken: tokens.id_token, mfa: amr.includes('mfa') || claims.acr === 'urn:logto:acr:mfa' })
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' }).setExpirationTime('12h').encrypt(key());
  return { session, next: payload.next.startsWith('/') && !payload.next.startsWith('//') ? payload.next : '/compte' };
}

export const cookieOptions = (maxAge: number) => ({ httpOnly: true, secure: secure(), sameSite: 'lax' as const, path: '/', maxAge });

export interface User {
  id: string; email: string | null; phone: string | null; name: string | null; locale: string;
  pseudo: string | null; photo_path: string | null; theme: 'light' | 'dark' | 'system';
  preferences: { channels?: Record<string, boolean>; notif?: Record<string, boolean> };
  internal_role: 'supervisor' | 'tech_admin' | null; sessionId: string; mfa: boolean; idToken: string;
}
export async function currentUser(): Promise<User | null> {
  const raw = (await cookies()).get('gid_session')?.value;
  if (!raw) return null;
  try {
    const { payload } = await jwtDecrypt<{ sid: string; idToken: string; mfa: boolean }>(raw, key());
    const row = await one(
      `UPDATE sessions s SET last_seen_at=now() FROM users u WHERE s.id=$1 AND u.id=s.user_id AND s.ended_at IS NULL AND s.expires_at>now()
       RETURNING u.*, s.id AS "sessionId"`, [sha256(payload.sid)]);
    return row ? { ...row, mfa: payload.mfa, idToken: payload.idToken } : null;
  } catch {
    return null;
  }
}
export async function requireUser(next = '/compte'): Promise<User> {
  return (await currentUser()) ?? redirect(`/auth/login?next=${encodeURIComponent(next)}`);
}
/** Comptes internes : rôle + double authentification obligatoire. */
export async function requireInternal(role: 'supervisor' | 'tech_admin', next: string): Promise<User> {
  const user = await requireUser(next);
  if (user.internal_role !== role) redirect('/compte?erreur=acces');
  if (!user.mfa && process.env.ALLOW_NO_MFA_FOR_TESTS !== '1') redirect(`/auth/login?next=${encodeURIComponent(next)}&mfa=1`);
  return user;
}
/** Les actions serveur de Next vérifient déjà l'origine ; ceci protège les routes POST. */
export async function sameOrigin() {
  return (await headers()).get('origin') === new URL(base()).origin;
}
