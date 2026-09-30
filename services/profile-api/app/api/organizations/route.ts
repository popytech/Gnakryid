import { z } from "zod";

import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

const createSchema = z.object({
  /** Id de l'Organization telle que créée côté Zitadel — pas généré ici. */
  organizationId: z.string().min(1),
  legalName: z.string().min(1),
  country: z.string().optional(),
  sector: z.string().optional(),
});

/**
 * Complète une Organization Zitadel avec ses métadonnées métier GNAKRY.
 * Appelé juste après la création de l'organisation côté Zitadel (par le
 * flux d'inscription, ou par le webhook `org.added` une fois branché).
 */
export const POST = withErrorHandling(async (request) => {
  const auth = await requireAuth(request);
  const body = createSchema.safeParse(await request.json());
  if (!body.success) {
    return jsonError(400, body.error.message);
  }

  const existing = await prisma.organizationProfile.findUnique({
    where: { id: body.data.organizationId },
  });
  if (existing) {
    return jsonError(409, "Un profil existe déjà pour cette organisation.");
  }

  const profile = await prisma.organizationProfile.create({
    data: {
      id: body.data.organizationId,
      legalName: body.data.legalName,
      country: body.data.country,
      sector: body.data.sector,
      ownerUserId: auth.userId,
    },
  });

  await prisma.auditEvent.create({
    data: {
      actorUserId: auth.userId,
      organizationId: profile.id,
      eventType: "organization.profile_created",
      targetType: "organization",
      targetId: profile.id,
    },
  });

  return Response.json(profile, { status: 201 });
});
