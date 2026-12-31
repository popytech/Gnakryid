import { NextResponse } from "next/server";

import { AuthConfigError, getAuthEnv } from "@/lib/auth/env";
import { codeChallengeS256, randomToken } from "@/lib/auth/pkce";
import { COOKIES, encodeAuthTransaction } from "@/lib/auth/session";
import { getDiscovery } from "@/lib/auth/oidc";

/**
 * Page vers laquelle rediriger en cas de problème de configuration — à
 * adapter à votre produit (une page de connexion existante, par exemple).
 */
const CONFIG_ERROR_REDIRECT = "/?auth=indisponible";

/**
 * Démarre la connexion GNAKRY ID : Authorization Code + PKCE.
 * `?screen=signup` fait atterrir directement sur l'écran d'inscription
 * plutôt que sur la connexion — à utiliser pour un bouton « S'inscrire ».
 */
export async function GET(request: Request) {
  let env;
  try {
    env = getAuthEnv();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      return NextResponse.redirect(new URL(CONFIG_ERROR_REDIRECT, request.url));
    }
    throw error;
  }

  const url = new URL(request.url);
  const screenHint = url.searchParams.get("screen") === "signup" ? "signup" : undefined;

  const state = randomToken();
  const nonce = randomToken();
  const codeVerifier = randomToken();
  const codeChallenge = codeChallengeS256(codeVerifier);

  const discovery = await getDiscovery(env.issuer);
  if (!discovery.authorization_endpoint) {
    return NextResponse.redirect(new URL(CONFIG_ERROR_REDIRECT, request.url));
  }
  const authorizeUrl = new URL(discovery.authorization_endpoint);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", env.clientId);
  authorizeUrl.searchParams.set("redirect_uri", env.redirectUri);
  authorizeUrl.searchParams.set("scope", "openid profile email");
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("nonce", nonce);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");
  if (screenHint) {
    authorizeUrl.searchParams.set("screen_hint", screenHint);
  }

  const tx = await encodeAuthTransaction({ state, nonce, codeVerifier }, env.sessionSecret);

  const response = NextResponse.redirect(authorizeUrl);
  response.cookies.set(COOKIES.tx, tx, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });
  return response;
}
