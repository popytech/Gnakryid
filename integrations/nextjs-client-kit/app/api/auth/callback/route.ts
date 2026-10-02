import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { AuthConfigError, getAuthEnv } from "@/lib/auth/env";
import { exchangeCodeForTokens, verifyIdToken } from "@/lib/auth/oidc";
import { COOKIES, decodeAuthTransaction, encodeSession } from "@/lib/auth/session";

/** Pages de redirection en cas d'erreur — à adapter à votre produit. */
const REDIRECTS = {
  configError: "/?auth=indisponible",
  refused: "/?auth=refuse",
  invalid: "/?auth=invalide",
  expired: "/?auth=expire",
  success: "/",
};

/**
 * Retour de GNAKRY ID : vérifie `state`, échange le `code` contre des
 * tokens, vérifie le `id_token` (signature, issuer, audience, nonce), puis
 * ouvre une session propre au produit — jamais les tokens GNAKRY ID bruts
 * dans un cookie lisible.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);

  let env;
  try {
    env = getAuthEnv();
  } catch (error) {
    if (error instanceof AuthConfigError) {
      return NextResponse.redirect(new URL(REDIRECTS.configError, url.origin));
    }
    throw error;
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const errorParam = url.searchParams.get("error");

  if (errorParam) {
    return NextResponse.redirect(new URL(REDIRECTS.refused, url.origin));
  }
  if (!code || !state) {
    return NextResponse.redirect(new URL(REDIRECTS.invalid, url.origin));
  }

  const cookieStore = await cookies();
  const txCookie = cookieStore.get(COOKIES.tx)?.value;
  if (!txCookie) {
    return NextResponse.redirect(new URL(REDIRECTS.expired, url.origin));
  }

  let tx;
  try {
    tx = await decodeAuthTransaction(txCookie, env.sessionSecret);
  } catch {
    return NextResponse.redirect(new URL(REDIRECTS.expired, url.origin));
  }

  if (tx.state !== state) {
    return NextResponse.redirect(new URL(REDIRECTS.invalid, url.origin));
  }

  const tokens = await exchangeCodeForTokens({
    issuer: env.issuer,
    clientId: env.clientId,
    clientSecret: env.clientSecret,
    redirectUri: env.redirectUri,
    code,
    codeVerifier: tx.codeVerifier,
  });

  const claims = await verifyIdToken({
    idToken: tokens.id_token,
    issuer: env.issuer,
    clientId: env.clientId,
    nonce: tx.nonce,
  });

  const session = await encodeSession(
    {
      sub: claims.sub,
      name: claims.name ?? claims.nickname ?? null,
      email: claims.email ?? null,
    },
    env.sessionSecret,
  );

  const response = NextResponse.redirect(new URL(REDIRECTS.success, url.origin));
  response.cookies.set(COOKIES.session, session, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  response.cookies.delete(COOKIES.tx);
  return response;
}
