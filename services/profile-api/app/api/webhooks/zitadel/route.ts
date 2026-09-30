import type { Prisma } from "@prisma/client";

import { getEnv } from "@/lib/env";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Réception des événements Zitadel (Actions v2, ou Notification externe).
 *
 * ATTENTION — À FINALISER avant mise en service réelle : ce endpoint suppose
 * qu'un en-tête `X-Webhook-Secret` est configuré manuellement dans l'Action
 * Zitadel pour transporter `ZITADEL_WEBHOOK_SECRET`. Le nom exact du champ à
 * renseigner dans la console Zitadel et la forme exacte du payload (JSON
 * envoyé par une Action) doivent être vérifiés dans la console au moment de
 * configurer la première Action, puis ce fichier ajusté en conséquence — je
 * n'ai pas pu le vérifier en conditions réelles pendant ce cadrage. En
 * attendant, le corps brut est conservé intégralement dans `metadata` pour
 * ne rien perdre même si le nom des champs `eventType`/`targetId` ci-dessous
 * doit encore être corrigé.
 */
export const POST = withErrorHandling(async (request) => {
  const secret = request.headers.get("x-webhook-secret");
  if (secret !== getEnv().ZITADEL_WEBHOOK_SECRET) {
    return jsonError(401, "Secret de webhook invalide.");
  }

  const payload = (await request.json()) as Record<string, unknown>;

  await prisma.auditEvent.create({
    data: {
      actorUserId: typeof payload.userId === "string" ? payload.userId : "zitadel",
      eventType: typeof payload.type === "string" ? payload.type : "zitadel.unknown_event",
      targetType: "zitadel_event",
      targetId: typeof payload.aggregateId === "string" ? payload.aggregateId : "unknown",
      metadata: payload as Prisma.InputJsonValue,
    },
  });

  return Response.json({ received: true });
});
