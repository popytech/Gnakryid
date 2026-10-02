import { z } from "zod";

import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  legalName: z.string().min(1),
  country: z.string().optional(),
  sector: z.string().optional(),
});

/**
 * Crée une organisation métier GNAKRY. Auth0 ne porte pas la notion
 * d'organisation (volontairement — voir prisma/schema.prisma) : l'id est
 * donc généré ici, pas reçu d'un fournisseur externe. L'utilisateur
 * authentifié en devient l'owner et le premier membre.
 */
export const POST = withErrorHandling(async (request) => {
  const auth = await requireAuth(request);
  const body = createSchema.safeParse(await request.json());
  if (!body.success) {
    return jsonError(400, body.error.message);
  }

  const profile = await prisma.organizationProfile.create({
    data: {
      legalName: body.data.legalName,
      country: body.data.country,
      sector: body.data.sector,
      ownerUserId: auth.userId,
      memberships: {
        create: { userId: auth.userId, role: "owner" },
      },
    },
  });

  await prisma.auditEvent.create({
    data: {
      actorUserId: auth.userId,
      organizationId: profile.id,
      eventType: "organization.created",
      targetType: "organization",
      targetId: profile.id,
    },
  });

  return Response.json(profile, { status: 201 });
});
