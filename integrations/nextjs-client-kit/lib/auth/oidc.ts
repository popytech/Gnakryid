import { createRemoteJWKSet, jwtVerify } from "jose";

/**
 * Échanges OIDC avec GNAKRY ID. `jwks_uri` est résolu via la découverte OIDC
 * standard plutôt que deviné, pour rester correct quel que soit le
 * fournisseur OIDC derrière `GNAKRY_ID_ISSUER`.
 */

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();
const discoveryCache = new Map<string, Promise<DiscoveryConfig>>();

export interface DiscoveryConfig {
  authorization_endpoint?: string;
  token_endpoint?: string;
  end_session_endpoint?: string;
  jwks_uri?: string;
  issuer?: string;
}

export async function getDiscovery(issuer: string): Promise<DiscoveryConfig> {
  const normalizedIssuer = issuer.replace(/\/$/, "");
  let pending = discoveryCache.get(normalizedIssuer);
  if (!pending) {
    pending = (async () => {
      const res = await fetch(`${normalizedIssuer}/.well-known/openid-configuration`, { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Découverte OIDC impossible pour ${normalizedIssuer} : ${res.status}`);
      }
      return (await res.json()) as DiscoveryConfig;
    })();
    discoveryCache.set(normalizedIssuer, pending);
  }
  return pending;
}

async function getJwks(issuer: string) {
  const cached = jwksCache.get(issuer);
  if (cached) return cached;

  const config = await getDiscovery(issuer);
  if (!config.jwks_uri) {
    throw new Error("Le document de découverte OIDC ne contient pas jwks_uri.");
  }

  const jwks = createRemoteJWKSet(new URL(config.jwks_uri));
  jwksCache.set(issuer, jwks);
  return jwks;
}

export interface TokenResponse {
  id_token: string;
  access_token: string;
  token_type: string;
  expires_in: number;
}

/** Échange le `code` contre des tokens — POST classique, jamais côté navigateur. */
export async function exchangeCodeForTokens(params: {
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  code: string;
  codeVerifier: string;
}): Promise<TokenResponse> {
  const config = await getDiscovery(params.issuer);
  if (!config.token_endpoint) {
    throw new Error("Le document de découverte OIDC ne contient pas token_endpoint.");
  }
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: params.clientId,
    client_secret: params.clientSecret,
    code: params.code,
    redirect_uri: params.redirectUri,
    code_verifier: params.codeVerifier,
  });
  const res = await fetch(config.token_endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!res.ok) {
    throw new Error(`Échange de code OIDC refusé (${res.status}) : ${await res.text()}`);
  }

  return (await res.json()) as TokenResponse;
}

export interface IdTokenClaims {
  sub: string;
  name?: string;
  nickname?: string;
  email?: string;
}

/** Vérifie la signature, l'émetteur, l'audience et le nonce du `id_token`. */
export async function verifyIdToken(params: {
  idToken: string;
  issuer: string;
  clientId: string;
  nonce: string;
}): Promise<IdTokenClaims> {
  const jwks = await getJwks(params.issuer);
  const { payload } = await jwtVerify(params.idToken, jwks, {
    issuer: params.issuer,
    audience: params.clientId,
  });

  if (payload.nonce !== params.nonce) {
    throw new Error("Nonce du id_token invalide — tentative de rejeu possible.");
  }
  if (typeof payload.sub !== "string") {
    throw new Error("Le id_token ne porte pas de claim sub exploitable.");
  }

  return {
    sub: payload.sub,
    name: typeof payload.name === "string" ? payload.name : undefined,
    nickname: typeof payload.nickname === "string" ? payload.nickname : undefined,
    email: typeof payload.email === "string" ? payload.email : undefined,
  };
}
