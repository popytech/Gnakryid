import { z } from "zod";

import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const grantSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
});

/**
 * Octroie l'accès d'une organisation à un produit. Ne crée que la ligne de
 * suivi côté GNAKRY ID (source de vérité du statut) — l'attribution du rôle
 * métier côté Zitadel (UserGrant sur le Project du produit) est une étape
 * séparée, faite par le produit lui-même ou par un flux d'onboarding dédié
 * une fois qu'un premier produit existe réellement.
 */
export const POST = withErrorHandling(async (request) => {
  const auth = await requireAuth(request);
  const body = grantSchema.safeParse(await request.json());
  if (!body.success) {
    return jsonError(400, body.error.message);
  }

  const org = await prisma.organizationProfile.findUnique({
    where: { id: body.data.organizationId },
  });
  if (!org) {
    return jsonError(404, "Organisation introuvable.");
  }
  if (org.ownerUserId !== auth.userId) {
    return jsonError(403, "Seul l'owner de l'organisation peut accorder un accès produit.");
  }

  const access = await prisma.productAccess.upsert({
    where: {
      organizationId_productId: {
        organizationId: body.data.organizationId,
        productId: body.data.productId,
      },
    },
    create: {
      organizationId: body.data.organizationId,
      productId: body.data.productId,
      grantedByUserId: auth.userId,
    },
    update: {
      status: "active",
      grantedByUserId: auth.userId,
      grantedAt: new Date(),
      revokedByUserId: null,
      revokedAt: null,
    },
  });

  await prisma.auditEvent.create({
    data: {
      actorUserId: auth.userId,
      organizationId: body.data.organizationId,
      eventType: "product_access.granted",
      targetType: "product_access",
      targetId: access.id,
      metadata: { productId: body.data.productId },
    },
  });

  return Response.json(access, { status: 201 });
});
