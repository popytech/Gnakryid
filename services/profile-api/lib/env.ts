import { z } from "zod";

/**
 * Ce service n'est jamais rendu au navigateur : contrairement au site GNAKRY
 * GROUP (qui masque poliment une fonctionnalité si une variable manque), une
 * variable absente ici doit faire échouer une requête plutôt que de tourner
 * silencieusement en mode dégradé.
 *
 * Validée à la demande (pas au chargement du module) : `next build` importe
 * les fichiers de route pour analyser leurs métadonnées, sans variables
 * d'environnement réelles disponibles à ce moment-là — une validation
 * immédiate ferait échouer le build lui-même, alors que seul le démarrage en
 * production doit échouer si la configuration est incomplète.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  /** Issuer OIDC du tenant Auth0, ex. https://gnakry.eu.auth0.com/ */
  AUTH0_ISSUER: z.string().url(),
  /** Valeur configurée comme "Authorization Token" du Log Stream Auth0. */
  AUTH0_LOG_STREAM_TOKEN: z.string().min(16),
});

let cached: z.infer<typeof schema> | null = null;

export function getEnv() {
  if (!cached) {
    cached = schema.parse({
      DATABASE_URL: process.env.DATABASE_URL,
      AUTH0_ISSUER: process.env.AUTH0_ISSUER,
      AUTH0_LOG_STREAM_TOKEN: process.env.AUTH0_LOG_STREAM_TOKEN,
    });
  }
  return cached;
}
