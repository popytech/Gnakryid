import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Lecture d'un profil d'organisation.
 *
 * Autorisation volontairement simple pour ce premier jet : seul l'owner
 * (celui qui a créé le profil) peut le lire. La table `Membership` existe
 * déjà (plusieurs utilisateurs peuvent appartenir à l'organisation), mais
 * l'autorisation "tout membre peut lire" n'est pas encore branchée ici — à
 * faire quand un premier produit aura vraiment besoin de rôles multiples par
 * organisation.
 */
export const GET = withErrorHandling(
  async (request, { params }: { params: Promise<{ id: string }> }) => {
    const auth = await requireAuth(request);
    const { id } = await params;

    const profile = await prisma.organizationProfile.findUnique({ where: { id } });
    if (!profile) {
      return jsonError(404, "Organisation introuvable.");
    }
    if (profile.ownerUserId !== auth.userId) {
      return jsonError(403, "Accès refusé à ce profil d'organisation.");
    }

    return Response.json(profile);
  },
);
