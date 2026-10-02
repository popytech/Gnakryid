import { cookies } from "next/headers";

import { COOKIES, decodeSession, type UserSession } from "./session";

/**
 * Lit la session depuis un composant serveur — pas d'appel réseau, le
 * cookie est déjà disponible côté serveur. Retourne `null` si absent,
 * expiré ou si SESSION_SECRET manque : jamais d'erreur qui ferait planter
 * une page.
 *
 * Attention : appeler ceci dans un layout ou un composant partagé par
 * beaucoup de pages rend ces pages dynamiques (perte du rendu statique).
 * Si ce n'est pas souhaité, préférer exposer `/api/auth/session` et le
 * consommer depuis un petit composant client isolé.
 */
export async function getCurrentUser(): Promise<UserSession | null> {
  const sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) return null;

  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIES.session)?.value;
  if (!token) return null;

  return decodeSession(token, sessionSecret);
}
