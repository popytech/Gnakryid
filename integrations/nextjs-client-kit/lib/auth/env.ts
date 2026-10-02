/**
 * Variables nécessaires au flux de connexion GNAKRY ID. Validée à la
 * demande (pas au chargement du module) : `next build` importe les
 * fichiers de route pour analyser leurs métadonnées, sans variables
 * d'environnement réelles disponibles à ce moment-là — une validation
 * immédiate ferait échouer le build, alors que seule une requête vers
 * /api/auth/* doit échouer si la configuration est incomplète.
 */
export interface AuthEnv {
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  sessionSecret: string;
}

export class AuthConfigError extends Error {}

export function getAuthEnv(): AuthEnv {
  const issuer = process.env.GNAKRY_ID_ISSUER;
  const clientId = process.env.GNAKRY_ID_CLIENT_ID;
  const clientSecret = process.env.GNAKRY_ID_CLIENT_SECRET;
  const redirectUri = process.env.GNAKRY_ID_REDIRECT_URI;
  const sessionSecret = process.env.SESSION_SECRET;

  if (!issuer || !clientId || !clientSecret || !redirectUri || !sessionSecret) {
    throw new AuthConfigError(
      "GNAKRY_ID_ISSUER, GNAKRY_ID_CLIENT_ID, GNAKRY_ID_CLIENT_SECRET, GNAKRY_ID_REDIRECT_URI et SESSION_SECRET sont requis pour la connexion GNAKRY ID.",
    );
  }

  return { issuer, clientId, clientSecret, redirectUri, sessionSecret };
}
