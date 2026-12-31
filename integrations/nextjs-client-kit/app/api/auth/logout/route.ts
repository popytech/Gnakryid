import { NextResponse } from "next/server";

import { AuthConfigError, getAuthEnv } from "@/lib/auth/env";
import { COOKIES } from "@/lib/auth/session";
import { getDiscovery } from "@/lib/auth/oidc";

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

  let logoutUrl: URL;
  try {
    const discovery = await getDiscovery(env.issuer);
    if (!discovery.end_session_endpoint) throw new Error("end_session_endpoint absent");
    logoutUrl = new URL(discovery.end_session_endpoint);
  } catch {
    const response = NextResponse.redirect(new URL("/", url.origin));
    response.cookies.delete(COOKIES.session);
    return response;
  }
  logoutUrl.searchParams.set("client_id", env.clientId);
  logoutUrl.searchParams.set("post_logout_redirect_uri", new URL("/", url.origin).toString());

  const response = NextResponse.redirect(logoutUrl);
  response.cookies.delete(COOKIES.session);
  return response;
}
