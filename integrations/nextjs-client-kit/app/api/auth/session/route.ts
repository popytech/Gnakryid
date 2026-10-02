import { NextResponse } from "next/server";

import { getCurrentUser } from "@/lib/auth/current-user";

/**
 * Lecture de la session en cours — utile pour vérifier que la connexion a
 * fonctionné, et point d'entrée pour un affichage de l'état connecté qui ne
 * rende pas tout le site dynamique (petit composant client qui appelle
 * cette route, plutôt que lire le cookie directement dans un layout).
 */
export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}
