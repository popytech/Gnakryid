/** Tarifs de l'API de vérification (GNF). */
export const PRICE = { individu: 6_500, entreprise: 25_000 } as const;
export const FREE_CHECKS = 100;
export const PLANS = [
  { id: 'lancement', name: 'Lancement', price: 600_000, checks: 100, perks: ['Clé API', 'Support par e-mail'] },
  { id: 'starter', name: 'Starter', price: 2_500_000, checks: 500, perks: ['Clé API', 'Support par e-mail', 'Suivi des vérifications'], popular: true },
  { id: 'croissance', name: 'Croissance', price: 8_000_000, checks: 2_000, perks: ['Clé API', 'Support prioritaire', 'Suivi des vérifications'] },
  { id: 'scale', name: 'Scale', price: 35_000_000, checks: 10_000, perks: ['Clé API', 'Support prioritaire', 'Accompagnement dédié'] },
] as const;
export const gnf = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n).replace(/\u202f/g, ' ')} GNF`;

/** Ce que coûte la prochaine vérification : offerte, comprise dans le forfait, ou à l'unité. */
export function nextPrice(type: keyof typeof PRICE, total: number, thisMonth: number, plan: string | null) {
  if (total < FREE_CHECKS) return 0;
  const included = PLANS.find((p) => p.id === plan)?.checks ?? 0;
  return thisMonth < included ? 0 : PRICE[type];
}
