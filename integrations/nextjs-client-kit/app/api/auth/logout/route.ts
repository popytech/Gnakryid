import { NextResponse } from "next/server";

import { AuthConfigError, getAuthEnv } from "@/lib/auth/env";
import { COOKIES } from "@/lib/auth/session";

/**
 * Déconnexion : efface la session locale ET la session SSO côté GNAKRY ID
 * (sinon un nouveau clic sur « Se connecter » rouvrirait une session sans
 * redemander le mot de passe). `returnTo` doit être dans la liste blanche
 * `allowed_logout_urls` de l'Application (voir infra/main.tf).
 */
export async function GET(request: Request) {
  const url = new URL(request.url);

  let env;
  try {
    env = getAuthEnv();
  } catch (error) {
    if (!(error instanceof AuthConfigError)) throw error;
    const response = NextResponse.redirect(new URL("/", url.origin));
    response.cookies.delete(COOKIES.session);
    return response;
  }

  const logoutUrl = new URL(`${env.issuer.replace(/\/$/, "")}/v2/logout`);
  logoutUrl.searchParams.set("client_id", env.clientId);
  logoutUrl.searchParams.set("returnTo", new URL("/", url.origin).toString());

  const response = NextResponse.redirect(logoutUrl);
  response.cookies.delete(COOKIES.session);
  return response;
}
