import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Révoque un accès produit. C'est l'endpoint qui répond au critère
 * d'acceptation du CDC §7.4 : « un owner peut retirer immédiatement l'accès
 * d'un membre ». La révocation est écrite ici en premier (source de vérité),
 * indépendamment de la latence de propagation d'un éventuel UserGrant côté
 * Zitadel — un produit qui appelle GET /api/product-access/check verra le
 * nouveau statut immédiatement.
 */
export const DELETE = withErrorHandling(
  async (request, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await requireAuth(request);
    const { id } = await params;

    const access = await prisma.productAccess.findUnique({
      where: { id },
      include: { organization: true },
    });
    if (!access) {
      return jsonError(404, "Accès produit introuvable.");
    }
    if (access.organization.ownerUserId !== auth.userId) {
      return jsonError(403, "Seul l'owner de l'organisation peut révoquer cet accès.");
    }
    if (access.status === "revoked") {
      return Response.json(access);
    }

    const revoked = await prisma.productAccess.update({
      where: { id },
      data: {
        status: "revoked",
        revokedByUserId: auth.userId,
        revokedAt: new Date(),
      },
    });

    await prisma.auditEvent.create({
      data: {
        actorUserId: auth.userId,
        organizationId: access.organizationId,
        eventType: "product_access.revoked",
        targetType: "product_access",
        targetId: access.id,
        metadata: { productId: access.productId },
      },
    });

    return Response.json(revoked);
  },
);
