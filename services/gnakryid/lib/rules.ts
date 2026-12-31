/** Moteur de décision : règles codées, chaque point est explicable. Aucune IA ici. */
import type { Reading } from './ai/types';

export const DEFAULT_THRESHOLDS = {
  medium: 30, high: 60, minConfidence: 0.9, maxFailures: 3, ownershipShare: 25,
  maxRejectRate: 0.4, maxDisagreementRate: 0.3, breakerSample: 20,
};
export type Thresholds = typeof DEFAULT_THRESHOLDS;

export const POINTS = {
  sanction_confirmed: 100, sanction_possible: 40, rccm_duplicate: 40, mismatch: 30,
  face: 30, tampering: 30, sensitive_activity: 20, young_company: 10,
} as const;

export interface Signal { code: keyof typeof POINTS; documents: string[]; detail: string }
export interface Doc { type: string; a: Reading; b: Reading }
export interface Input {
  declared: { name: string; activity: string; representative: string; address?: string };
  declarantIsDirector: boolean;
  docs: Doc[];
  face: 'passed' | 'failed' | 'uncertain';
  sanctions: { name: string; match: 'possible' | 'confirmed' }[];
  rccmUsedByOther: boolean;
  now: Date;
}
export interface Outcome {
  decision: 'verified' | 'needs_correction' | 'rejected';
  score: number; reason: string; signals: Signal[];
  rejected: { type: string; reason: string }[]; missing: string[];
  expiresAt: string | null; disagreement: boolean;
}

export const normalize = (v = '') => v.normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const compact = (v = '') => normalize(v).replace(/ /g, '');
/** Même personne ou même dénomination, quel que soit l'ordre des mots. */
export const sameName = (a: string, b: string) => {
  const x = normalize(a).split(' ').sort().join(' '), y = normalize(b).split(' ').sort().join(' ');
  return x.length > 0 && x === y;
};
const isName = (field: string) => /name/.test(field);
const agree = (field: string, a: string, b: string) => (isName(field) ? sameName(a, b) : compact(a) === compact(b));

const KEY_FIELDS: Record<string, string[]> = {
  rccm: ['rccm_number', 'company_name', 'director_name', 'registration_date'],
  nif: ['nif_number', 'company_name'],
  statutes: ['company_name', 'manager_name', 'associates'],
  id_front: ['full_name', 'id_number', 'expiry_date'],
  passport: ['full_name', 'id_number', 'expiry_date'],
  held_id: ['full_name', 'id_number'],
  power: ['grantor_name', 'proxy_name', 'signed'],
  address: ['address'],
};
/** Champs comparés seulement s'ils se ressemblent littéralement (texte long). */
const LOOSE = new Set(['associates', 'address']);

export function requiredDocuments(declarantIsDirector: boolean, types: string[]) {
  const id = types.includes('passport') ? ['passport'] : ['id_front', 'id_back'];
  return ['rccm', 'nif', 'statutes', ...id, 'held_id', ...(declarantIsDirector ? [] : ['power'])];
}

/** Fusionne les deux lectures ; un désaccord sur un champ clé rend la pièce illisible. */
export function reconcile(doc: Doc, t: Thresholds) {
  const values: Record<string, string> = {};
  const { a, b } = doc;
  const sameType = (x: string) => x === doc.type;
  if (!a.readable || !b.readable) return { values, problem: 'Pièce illisible : renvoyez une copie nette et complète.', disagreement: a.readable !== b.readable };
  if (!sameType(a.document_type) || !sameType(b.document_type))
    return { values, problem: 'Ce fichier ne correspond pas à la pièce demandée.', disagreement: a.document_type !== b.document_type };
  for (const field of KEY_FIELDS[doc.type] ?? []) {
    const x = a.fields.find((f) => f.name === field), y = b.fields.find((f) => f.name === field);
    if (!x && !y) return { values, problem: `Information introuvable sur la pièce (${field}).`, disagreement: false };
    if (x && y) {
      const same = LOOSE.has(field)
        ? normalize(x.value).split(' ').filter((w) => normalize(y.value).includes(w)).length >= normalize(x.value).split(' ').length * 0.7
        : agree(field, x.value, y.value);
      if (!same) return { values, problem: 'Lecture incertaine : renvoyez une copie plus nette.', disagreement: true };
      values[field] = x.value;
    } else {
      // Un seul lecteur : jamais utilisé seul.
      return { values, problem: 'Lecture incertaine : renvoyez une copie plus nette.', disagreement: true };
    }
    if (Math.max(x.confidence, y.confidence) < t.minConfidence && !LOOSE.has(field)) {
      // Confiance faible des deux côtés : la confirmation croisée ci-dessus reste exigée.
      if (Math.min(x.confidence, y.confidence) < 0.5) return { values, problem: 'Lecture incertaine : renvoyez une copie plus nette.', disagreement: false };
    }
  }
  return { values, problem: null, disagreement: false };
}

const SENSITIVE = /\b(CHANGE|CRYPTO\w*|PARIS?|JEUX|CASINO|LOTERIE|ARMES?|FORAGE|OR|DIAMANT\w*|TRANSFERT D ARGENT|FOREX|TRADING)\b/;

export function decide(input: Input, t: Thresholds, failures: number): Outcome {
  const signals: Signal[] = [];
  const rejected: Outcome['rejected'] = [];
  const v: Record<string, Record<string, string>> = {};
  let disagreement = false;
  const add = (code: Signal['code'], documents: string[], detail: string) => signals.push({ code, documents, detail });

  for (const doc of input.docs) {
    const r = reconcile(doc, t);
    disagreement ||= r.disagreement;
    if (r.problem) rejected.push({ type: doc.type, reason: r.problem });
    else v[doc.type] = r.values;
    if (doc.a.tampering_signs.length || doc.b.tampering_signs.length)
      add('tampering', [doc.type], 'Trace possible de modification.');
  }
  const present = input.docs.map((d) => d.type);
  const missing = requiredDocuments(input.declarantIsDirector, present).filter((d) => !present.includes(d));

  const id = v.passport ?? v.id_front;
  const compare = (x: string | undefined, y: string | undefined, documents: string[], label: string, name = false) => {
    if (x && y && !(name ? sameName(x, y) : compact(x) === compact(y))) add('mismatch', documents, `${label} différent d'une pièce à l'autre.`);
  };
  compare(v.rccm?.company_name, v.nif?.company_name, ['nif'], 'Dénomination', true);
  compare(v.rccm?.company_name, v.statutes?.company_name, ['statutes'], 'Dénomination', true);
  compare(v.rccm?.company_name, input.declared.name, ['rccm'], 'Dénomination déclarée', true);
  compare(v.rccm?.director_name, v.statutes?.manager_name, ['statutes'], 'Dirigeant', true);
  const idType = v.passport ? 'passport' : 'id_front';
  compare(id?.full_name, input.declared.representative, [idType], 'Nom du représentant', true);
  compare(id?.full_name, v.held_id?.full_name, ['held_id'], 'Nom sur la pièce tenue', true);
  compare(id?.id_number, v.held_id?.id_number, ['held_id'], 'Numéro sur la pièce tenue');
  if (input.declarantIsDirector) compare(v.rccm?.director_name, id?.full_name, [idType], 'Dirigeant', true);
  else {
    compare(v.rccm?.director_name, v.power?.grantor_name, ['power'], 'Mandant', true);
    compare(id?.full_name, v.power?.proxy_name, ['power'], 'Mandataire', true);
    if (v.power && normalize(v.power.signed) !== 'OUI') rejected.push({ type: 'power', reason: 'Signature absente du pouvoir.' });
  }
  if (id?.expiry_date && new Date(id.expiry_date) <= input.now) rejected.push({ type: idType, reason: 'Pièce d’identité expirée.' });
  if (v.address && input.declared.address) {
    const words = normalize(input.declared.address).split(' ').filter((w) => w.length > 2);
    if (words.filter((w) => normalize(v.address.address).includes(w)).length < words.length / 2)
      add('mismatch', ['address'], 'Adresse différente de l’adresse déclarée.');
  }
  if (input.face !== 'passed') add('face', ['held_id'], input.face === 'failed' ? 'Contrôle du visage échoué.' : 'Contrôle du visage incertain.');
  for (const s of input.sanctions) add(s.match === 'confirmed' ? 'sanction_confirmed' : 'sanction_possible', [], 'Correspondance sur une liste de sanctions.');
  if (input.rccmUsedByOther) add('rccm_duplicate', ['rccm'], 'RCCM déjà utilisé par un autre marchand.');
  if (SENSITIVE.test(normalize(input.declared.activity)) || normalize(input.declared.activity).length < 8)
    add('sensitive_activity', [], 'Activité sensible ou mal décrite.');
  const created = v.rccm?.registration_date ? new Date(v.rccm.registration_date) : null;
  if (created && input.now.getTime() - created.getTime() < 90 * 86400e3) add('young_company', [], 'Entreprise créée depuis moins de 3 mois.');

  // Un même signal ne compte qu'une fois.
  const score = Math.min(100, [...new Set(signals.map((s) => s.code))].reduce((n, c) => n + POINTS[c], 0));
  const year = new Date(input.now);
  year.setFullYear(year.getFullYear() + 1);
  const idExpiry = id?.expiry_date ? new Date(id.expiry_date) : year;
  const base = { score, signals, rejected, missing, disagreement, expiresAt: null as string | null };
  const reasons = [...new Set([...signals.map((s) => s.detail), ...rejected.map((r) => r.reason), ...missing.map((m) => `Pièce manquante : ${m}.`)])].join(' ');

  if (score >= t.high) return { ...base, decision: 'rejected', reason: reasons };
  const problems = rejected.length || missing.length || score >= t.medium || signals.some((s) => s.code === 'mismatch' || s.code === 'face' || s.code === 'tampering');
  if (problems) {
    for (const s of signals) for (const type of s.documents) if (!rejected.some((r) => r.type === type)) rejected.push({ type, reason: s.detail });
    if (score >= t.medium && !present.includes('address')) missing.push('address');
    if (failures + 1 >= t.maxFailures) return { ...base, decision: 'rejected', reason: `Troisième échec. ${reasons}` };
    return { ...base, decision: 'needs_correction', reason: reasons || 'Un justificatif d’adresse est nécessaire.' };
  }
  return { ...base, decision: 'verified', reason: 'Les pièces sont cohérentes entre elles.', expiresAt: (idExpiry < year ? idExpiry : year).toISOString() };
}
