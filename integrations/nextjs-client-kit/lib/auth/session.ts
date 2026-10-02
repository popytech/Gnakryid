import { createHash } from "node:crypto";

import { EncryptJWT, jwtDecrypt } from "jose";

/**
 * Session chiffrée (JWE, A256GCM) — illisible et non falsifiable sans
 * SESSION_SECRET, toujours httpOnly (inaccessible en JS, jamais dans
 * localStorage). Jamais les tokens GNAKRY ID bruts dans le cookie.
 *
 * Si CE produit a déjà sa propre base de données / son propre système de
 * session, préférer y stocker la session plutôt que ce cookie auto-suffisant
 * — ce fichier est pensé pour un produit sans backend (cas de GNAKRY GROUP).
 */

const TX_COOKIE = "gnakry_auth_tx";
const SESSION_COOKIE = "gnakry_session";

function encryptionKey(secret: string): Uint8Array {
  return createHash("sha256").update(secret).digest();
}

export interface AuthTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
}

export async function encodeAuthTransaction(
  tx: AuthTransaction,
  sessionSecret: string,
): Promise<string> {
  return new EncryptJWT({ ...tx })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setExpirationTime("10m")
    .encrypt(encryptionKey(sessionSecret));
}

export async function decodeAuthTransaction(
  token: string,
  sessionSecret: string,
): Promise<AuthTransaction> {
  const { payload } = await jwtDecrypt(token, encryptionKey(sessionSecret));
  return payload as unknown as AuthTransaction;
}

export interface UserSession {
  sub: string;
  name: string | null;
  email: string | null;
}

export async function encodeSession(user: UserSession, sessionSecret: string): Promise<string> {
  return new EncryptJWT({ ...user })
    .setProtectedHeader({ alg: "dir", enc: "A256GCM" })
    .setExpirationTime("30d")
    .encrypt(encryptionKey(sessionSecret));
}

export async function decodeSession(
  token: string,
  sessionSecret: string,
): Promise<UserSession | null> {
  try {
    const { payload } = await jwtDecrypt(token, encryptionKey(sessionSecret));
    return payload as unknown as UserSession;
  } catch {
    return null;
  }
}

export const COOKIES = { tx: TX_COOKIE, session: SESSION_COOKIE } as const;
