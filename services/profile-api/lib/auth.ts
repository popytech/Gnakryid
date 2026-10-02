import { createRemoteJWKSet, jwtVerify } from "jose";

import { getEnv } from "./env";

/**
 * Vérifie un access token émis par GNAKRY ID (Auth0) avant d'exécuter une
 * route de ce service. On résout `jwks_uri` via le document de découverte
 * OIDC standard plutôt que de deviner l'URL des clés : ça reste correct quel
 * que soit le chemin interne qu'Auth0 utilise pour son JWKS, et ça
 * fonctionnerait de la même façon avec n'importe quel autre fournisseur
 * OIDC conforme.
 */

let jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

async function getJwks() {
  if (jwks) return jwks;

  const discoveryUrl = `${getEnv().AUTH0_ISSUER.replace(/\/$/, "")}/.well-known/openid-configuration`;
  const res = await fetch(discoveryUrl);
  if (!res.ok) {
    throw new Error(`Découverte OIDC impossible (${discoveryUrl}) : ${res.status}`);
  }
  const config = (await res.json()) as { jwks_uri?: string };
  if (!config.jwks_uri) {
    throw new Error("Le document de découverte OIDC ne contient pas jwks_uri.");
  }

  jwks = createRemoteJWKSet(new URL(config.jwks_uri));
  return jwks;
}

export class UnauthorizedError extends Error {}

export interface AuthContext {
  /** `sub` du token — l'identifiant utilisateur côté Auth0. */
  userId: string;
}

/**
 * Extrait et vérifie le Bearer token d'une requête entrante.
 * Lève `UnauthorizedError` si absent, expiré ou de signature invalide.
 */
export async function requireAuth(request: Request): Promise<AuthContext> {
  const header = request.headers.get("authorization");
  const token = header?.startsWith("Bearer ") ? header.slice("Bearer ".length) : null;
  if (!token) {
    throw new UnauthorizedError("En-tête Authorization: Bearer <token> manquant.");
  }

  const keySet = await getJwks();
  const { payload } = await jwtVerify(token, keySet, {
    issuer: getEnv().AUTH0_ISSUER,
  });

  if (typeof payload.sub !== "string") {
    throw new UnauthorizedError("Le token ne porte pas de claim sub exploitable.");
  }

  return { userId: payload.sub };
}
