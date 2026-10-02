import type { Prisma } from "@prisma/client";

import { getEnv } from "@/lib/env";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Réception des événements Auth0 via un Custom Log Stream (HTTP).
 *
 * Contrairement à un webhook classique, Auth0 envoie un LOT d'événements
 * groupés par lot dans `logs` (pas un événement par requête), authentifié
 * par la valeur exacte du header `Authorization` telle que configurée dans
 * Dashboard Auth0 → Monitoring → Streams → Custom Webhook → "Authorization
 * Token". Pas de signature HMAC côté Auth0 — la valeur du header EST le
 * secret, à transmettre dans AUTH0_LOG_STREAM_TOKEN.
 *
 * Référence : https://auth0.com/docs/customize/log-streams/custom-log-streams
 */
interface Auth0LogRecord {
  type?: string;
  user_id?: string;
  date?: string;
  ip?: string;
  user_agent?: string;
  [key: string]: unknown;
}

export const POST = withErrorHandling(async (request) => {
  const authorization = request.headers.get("authorization");
  if (authorization !== getEnv().AUTH0_LOG_STREAM_TOKEN) {
    return jsonError(401, "Authorization invalide.");
  }

  const body = (await request.json()) as { logs?: Auth0LogRecord[] };
  const logs = Array.isArray(body.logs) ? body.logs : [];

  if (logs.length > 0) {
    await prisma.auditEvent.createMany({
      data: logs.map((log) => ({
        actorUserId: log.user_id ?? "auth0",
        eventType: `auth0.${log.type ?? "unknown"}`,
        targetType: "auth0_log",
        targetId: log.user_id ?? "unknown",
        ip: log.ip,
        userAgent: log.user_agent,
        metadata: log as Prisma.InputJsonValue,
      })),
    });
  }

  return Response.json({ received: logs.length });
});
