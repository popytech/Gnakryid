import { NextResponse } from "next/server";

import { UnauthorizedError } from "./auth";

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

/**
 * Enveloppe une route : traduit une auth manquante/invalide en 401 propre et
 * toute autre exception en 500 générique — jamais le détail d'une erreur
 * interne renvoyé au client.
 *
 * Générique sur les arguments du handler plutôt que de fixer une signature
 * `(request, { params })` uniforme : une route sans segment dynamique
 * (`/api/organizations`) n'a pas de second argument, et Next.js type chaque
 * route handler selon ses propres segments — une signature figée casserait
 * le typage généré pour ces routes-là.
 */
export function withErrorHandling<Args extends unknown[]>(
  handler: (request: Request, ...args: Args) => Promise<Response>,
) {
  return async (request: Request, ...args: Args) => {
    try {
      return await handler(request, ...args);
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        return jsonError(401, error.message);
      }
      console.error(error);
      return jsonError(500, "Erreur interne.");
    }
  };
}
