/** Catalogue GNAKRY. Une application sans adresse n'est pas encore ouverte. */
export const PRODUCTS = [
  { id: 'gnakrypay', name: 'GnakryPay', code: 'GP', about: 'Paiements et agrégateur', url: process.env.GNAKRYPAY_URL || null },
  { id: 'gnakrysms', name: 'GNAKRYSMS', code: 'SM', about: 'SMS en volume pour les entreprises', url: process.env.GNAKRYSMS_URL || null },
  { id: 'watshop', name: 'WatShop', code: 'WS', about: 'Boutique en ligne sur WhatsApp', url: process.env.WATSHOP_URL || null },
  { id: 'gnakrycard', name: 'GNAKRYCARD', code: 'GC', about: 'Cartes virtuelles en dollars', url: process.env.GNAKRYCARD_URL || null },
  { id: 'cauri', name: 'CAURI', code: 'CA', about: 'Monnaie numérique utilitaire', url: process.env.CAURI_URL || null },
  { id: 'gnakrytalent', name: 'GNAKRYTALENT', code: 'GT', about: 'Recrutement et mise en relation', url: process.env.GNAKRYTALENT_URL || null },
];
export const product = (id: string) => PRODUCTS.find((p) => p.id === id);
