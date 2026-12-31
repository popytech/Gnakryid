export const STATUS_LABELS: Record<string, string> = {
  draft: 'À compléter', submitted: 'Reçu', processing: 'En analyse', reanalysis: 'Nouvelle analyse', needs_correction: 'Pièce à renvoyer',
  verified: 'Entreprise vérifiée', rejected: 'Refusé', expired: 'Expiré', revoked: 'Révoqué',
};
export const DOC_LABELS: Record<string, string> = {
  rccm: 'RCCM', nif: 'NIF', statutes: 'Statuts', id_front: 'Carte d’identité (recto)', id_back: 'Carte d’identité (verso)',
  passport: 'Passeport (page photo)', held_id: 'Photo en direct avec la pièce', power: 'Pouvoir signé', address: 'Justificatif d’adresse',
};

export const IDENTITY_CONSENT = {
  version: '2027-01',
  text: 'J’autorise GNAKRY ID à analyser automatiquement ma pièce d’identité et ma photo, y compris par les API d’intelligence artificielle d’Anthropic et d’OpenAI et par comparaison des visages. La décision est automatique. La photo est supprimée après 30 jours.',
};
