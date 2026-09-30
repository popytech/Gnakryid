import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Journal d'audit d'une organisation — CDC §7.4 : « chaque action
 * d'administration critique est enregistrée ». Lecture réservée à l'owner
 * pour l'instant, comme le reste des endpoints d'organisation.
 *
 * GET /api/audit?organizationId=...
 */
export const GET = withErrorHandling(async (request) => {
  const auth = await requireAuth(request);

  const url = new URL(request.url);
  const organizationId = url.searchParams.get("organizationId");
  if (!organizationId) {
    return jsonError(400, "organizationId est requis.");
  }

  const org = await prisma.organizationProfile.findUnique({ where: { id: organizationId } });
  if (!org) {
    return jsonError(404, "Organisation introuvable.");
  }
  if (org.ownerUserId !== auth.userId) {
    return jsonError(403, "Accès refusé au journal d'audit de cette organisation.");
  }

  const events = await prisma.auditEvent.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return Response.json(events);
});
