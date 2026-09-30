import { requireAuth } from "@/lib/auth";
import { jsonError, withErrorHandling } from "@/lib/http";
import { prisma } from "@/lib/prisma";

/**
 * Contrôle ciblé du statut d'un accès produit, à appeler avant une action
 * sensible (paiement, action admin) plutôt que de se fier à la seule
 * validité d'un access token — voir le flux décrit dans docs/ARCHITECTURE.md
 * du dépôt GNAKRY GROUP (§6 du plan GNAKRY ID). Un produit appelle cet
 * endpoint côté serveur en transmettant l'access token qu'il a lui-même déjà
 * validé pour cet utilisateur.
 *
 * GET /api/product-access/check?organizationId=...&productId=...
 */
export const GET = withErrorHandling(async (request) => {
  await requireAuth(request);

  const url = new URL(request.url);
  const organizationId = url.searchParams.get("organizationId");
  const productId = url.searchParams.get("productId");
  if (!organizationId || !productId) {
    return jsonError(400, "organizationId et productId sont requis.");
  }

  const access = await prisma.productAccess.findUnique({
    where: { organizationId_productId: { organizationId, productId } },
  });

  return Response.json({
    status: access?.status ?? "none",
    active: access?.status === "active",
  });
});
