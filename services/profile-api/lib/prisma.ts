import { PrismaClient } from "@prisma/client";

/**
 * Singleton standard Next.js : évite d'ouvrir une nouvelle connexion Postgres
 * à chaque rechargement à chaud en développement.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
