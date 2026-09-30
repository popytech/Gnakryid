import type { NextConfig } from "next";

/**
 * Profile Service GNAKRY ID — API only, aucune page servie.
 * Zitadel reste le fournisseur OIDC ; ce service ne porte que les objets
 * métier propres à GNAKRY (Organization, Product Access, Consent, Audit).
 */
const nextConfig: NextConfig = {
  reactStrictMode: true,
};

export default nextConfig;
