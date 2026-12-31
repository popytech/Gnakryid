/** Actions du marchand sur son dossier : consentement, informations, pièces, envoi, recours. */
import { z } from 'zod';
import { scan } from './antivirus';
import { sha256, token } from './crypto';
import { audit, one, pool, q } from './db';
import { analyse, gestureDone, GESTURES, VIRTUAL_CAMERA, type Gesture } from './face';
import { notifyOwner } from './pipeline';
import { imageProblem, MAX_BYTES, sniff } from './quality';
import { queue } from './queue';
import { requiredDocuments } from './rules';
import { store } from './storage';
import { emitVerification } from './webhooks';

export const CONSENT = {
  data: { version: '2027-01', text: 'J’autorise GNAKRY ID à collecter et analyser, par des systèmes automatisés (dont les API d’intelligence artificielle d’Anthropic et d’OpenAI), les pièces de mon entreprise et mon identité afin de la vérifier. La décision est automatique et je peux déposer un recours. Le produit demandeur ne reçoit que le statut, jamais les documents.' },
  selfie: { version: '2027-01', text: 'J’autorise la prise d’une photo en direct de mon visage à côté de ma pièce d’identité et sa comparaison avec celle-ci. Ces images sont supprimées 30 jours après la décision.' },
};
const EDITABLE = ['draft', 'needs_correction'];
const canUpload = (s: string) => EDITABLE.includes(s) || s === 'rejected'; // preuves d'un recours

export class Refus extends Error {}

/** Le premier utilisateur connecté qui ouvre le lien devient propriétaire du dossier. */
export async function ownVerification(id: string, userId: string) {
  await pool.query('UPDATE verifications SET owner_user_id=$2 WHERE id=$1 AND owner_user_id IS NULL', [id, userId]);
  const v = await one(
    `SELECT v.*, c.product FROM verifications v JOIN api_clients c ON c.id=v.api_client_id WHERE v.id=$1 AND v.owner_user_id=$2`, [id, userId]);
  if (!v) throw new Refus('Dossier introuvable.');
  return v;
}
export const hasConsent = async (id: string, kind: 'data' | 'selfie') => Boolean(await one('SELECT 1 FROM consents WHERE verification_id=$1 AND kind=$2', [id, kind]));
export async function consent(id: string, userId: string, product: string, kind: 'data' | 'selfie') {
  const c = CONSENT[kind];
  await pool.query('INSERT INTO consents (user_id,verification_id,kind,version,text,product) VALUES ($1,$2,$3,$4,$5,$6)', [userId, id, kind, c.version, c.text, product]);
}

export const BusinessForm = z.object({
  name: z.string().trim().min(2), legal_form: z.string().trim().min(2), nif: z.string().trim().max(50).default(''),
  activity: z.string().trim().min(3), website: z.string().trim().max(200).default(''), address: z.string().trim().min(5),
  monthly_volume: z.coerce.number().int().min(0), representative: z.string().trim().min(3),
  director: z.enum(['oui', 'non']), owners: z.string().trim().default(''),
});

export async function saveBusiness(v: any, userId: string, form: Record<string, unknown>) {
  if (!EDITABLE.includes(v.status)) throw new Refus('Ce dossier n’est plus modifiable.');
  const f = BusinessForm.parse(form);
  const owners = f.owners.split('\n').filter(Boolean).map((line) => {
    const [name, share] = line.split(':');
    if (!name?.trim() || !(Number(share) >= 0 && Number(share) <= 100)) throw new Refus('Bénéficiaires : une ligne « Nom complet : part % » par personne.');
    return [name.trim(), Number(share)] as const;
  });
  const values = [f.name, f.legal_form, f.nif, f.activity, f.website, f.address, f.monthly_volume];
  let id: string = v.business_id;
  const previous = id ? await one(`SELECT full_name FROM persons WHERE business_id=$1 AND role='representative'`, [id]) : null;
  if (id) await pool.query('UPDATE businesses SET name=$2,legal_form=$3,nif=$4,activity=$5,website=$6,address=$7,monthly_volume=$8 WHERE id=$1', [id, ...values]);
  else {
    id = (await one('INSERT INTO businesses (name,legal_form,nif,activity,website,address,monthly_volume) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id', values))!.id;
    await pool.query(`INSERT INTO memberships (user_id,business_id,role) VALUES ($1,$2,'owner')`, [userId, id]);
  }
  await pool.query('DELETE FROM persons WHERE business_id=$1', [id]);
  await pool.query(`INSERT INTO persons (business_id,full_name,role) VALUES ($1,$2,'representative')`, [id, f.representative]);
  for (const [name, share] of owners) await pool.query(`INSERT INTO persons (business_id,full_name,role,share) VALUES ($1,$2,'beneficial_owner',$3)`, [id, name, share]);
  await pool.query('UPDATE verifications SET business_id=$2, declarant_is_director=$3, updated_at=now() WHERE id=$1', [v.id, id, f.director === 'oui']);
  // Changement de dirigeant : les statuts « vérifiés » de cette entreprise ne valent plus.
  if (previous && previous.full_name !== f.representative) await revokeVerified(id, v.id);
}

export async function revokeVerified(businessId: string, except?: string) {
  for (const row of await q(`UPDATE verifications SET status='revoked', level=NULL, updated_at=now()
      WHERE business_id=$1 AND status='verified' AND id<>$2 RETURNING id, owner_user_id`, [businessId, except ?? ''])) {
    await emitVerification(row.id, 'revoked');
    await notifyOwner(row.owner_user_id, 'revoked');
  }
}

export const TYPES = ['rccm', 'nif', 'statutes', 'id_front', 'id_back', 'passport', 'held_id', 'power', 'address'];

async function checked(data: Buffer) {
  if (!data.length || data.length > MAX_BYTES) throw new Refus('Fichier vide ou de plus de 10 Mo.');
  const mime = sniff(data);
  const test = process.env.AI_PROVIDER === 'fake' && data.includes('%%GNAKRY-TEST%%');
  if (!mime && !test) throw new Refus('Formats acceptés : PDF, JPG et PNG.');
  if ((await scan(data)) !== 'clean') throw new Refus('Fichier refusé par l’antivirus.');
  if (!test && mime !== 'application/pdf') {
    const problem = await imageProblem(data);
    if (problem) throw new Refus(problem);
  }
  return mime ?? 'application/pdf';
}

export async function addDocument(v: any, userId: string, type: string, data: Buffer, meta: Record<string, unknown> = {}) {
  if (!canUpload(v.status)) throw new Refus('Ce dossier n’est plus modifiable.');
  if (!TYPES.includes(type)) throw new Refus('Type de pièce inconnu.');
  if (!(await hasConsent(v.id, 'data'))) throw new Refus('Votre accord est nécessaire avant tout envoi.');
  const mime = await checked(data);
  await pool.query(`UPDATE documents SET status='replaced', delete_after=now() WHERE verification_id=$1 AND type=$2 AND status<>'replaced'`, [v.id, type]);
  const d = (await one('INSERT INTO documents (verification_id,type,path,mime,sha256,meta) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
    [v.id, type, await store(data), mime, sha256(data), JSON.stringify(meta)]))!;
  await audit(userId, 'document.upload', d.id);
}

export const newGesture = () => {
  const keys = Object.keys(GESTURES) as (keyof typeof GESTURES)[];
  return keys[token(1).charCodeAt(0) % keys.length];
};

/** Dit tout de suite quoi corriger, au lieu d'attendre l'analyse du dossier. */
async function liveProblem(held: Buffer, moved: Buffer, gesture: Gesture) {
  const [a, b] = [await analyse(held), await analyse(moved)];
  if (!a[0] || !b[0]) throw new Refus('Visage non détecté : placez-vous face à la caméra, dans un endroit bien éclairé.');
  if (!a[1]) throw new Refus('La carte n’est pas visible : tenez-la à côté de votre visage, photo vers la caméra, sans reflet.');
  if (!gestureDone(gesture, a[0], b[0])) throw new Refus(`Geste non reconnu : « ${GESTURES[gesture]} », puis prenez la photo.`);
}

export async function addLivePhoto(v: any, userId: string, held: Buffer, moved: Buffer, gesture: string, camera: string) {
  const docs = await documentsOf(v.id);
  const has = (t: string) => docs.some((d) => d.type === t && d.status !== 'rejected');
  if (!has('passport') && !(has('id_front') && has('id_back'))) throw new Refus('Déposez d’abord votre carte d’identité (recto et verso) ou votre passeport.');
  if (!(await hasConsent(v.id, 'selfie'))) throw new Refus('Votre accord pour la photo est nécessaire.');
  if (VIRTUAL_CAMERA.test(camera)) throw new Refus('Caméra virtuelle détectée : utilisez la caméra de votre appareil.');
  if (!(gesture in GESTURES)) throw new Refus('Geste inconnu.');
  await checked(moved);
  if (process.env.AI_PROVIDER !== 'fake' || !held.includes('%%GNAKRY-TEST%%')) await liveProblem(held, moved, gesture as Gesture);
  await addDocument(v, userId, 'held_id', held, { movedPath: await store(moved), gesture, camera: camera.slice(0, 100) });
}

export async function documentsOf(id: string) {
  return q(`SELECT DISTINCT ON (type) id, type, status, reject_reason, created_at FROM documents
    WHERE verification_id=$1 AND status<>'replaced' AND deleted_at IS NULL ORDER BY type, created_at DESC`, [id]);
}

export function missingDocuments(v: any, docs: { type: string; status: string }[]) {
  const ok = docs.filter((d) => d.status !== 'rejected').map((d) => d.type);
  const needed = requiredDocuments(v.declarant_is_director, ok);
  if (v.message?.includes('Justificatif d’adresse')) needed.push('address');
  return needed.filter((t) => !ok.includes(t)).concat(docs.filter((d) => d.status === 'rejected' && !needed.includes(d.type)).map((d) => d.type));
}

export async function submit(v: any) {
  if (!EDITABLE.includes(v.status)) throw new Refus('Ce dossier a déjà été envoyé.');
  if (!v.business_id) throw new Refus('Complétez d’abord les informations de l’entreprise.');
  const missing = missingDocuments(v, await documentsOf(v.id));
  if (missing.length) throw new Refus('Il manque des pièces.');
  await pool.query(`UPDATE verifications SET status='submitted', submitted_at=now(), message=NULL, updated_at=now() WHERE id=$1`, [v.id]);
  await queue('analysis').add('run', { id: v.id }, { jobId: `${v.id}-${Date.now()}`, attempts: 3, backoff: { type: 'exponential', delay: 60_000 } });
  await emitVerification(v.id, 'submitted');
  await notifyOwner(v.owner_user_id, 'submitted');
}

/** Recours : de nouvelles preuves, analysées par un autre modèle. Une seule fois. */
export async function appeal(v: any) {
  if (v.status !== 'rejected' || v.appealed) throw new Refus('Aucun recours possible.');
  const added = await one(`SELECT 1 FROM documents d JOIN decisions x ON x.verification_id=d.verification_id
    WHERE d.verification_id=$1 AND d.created_at>x.created_at LIMIT 1`, [v.id]);
  if (!added) throw new Refus('Ajoutez au moins une nouvelle preuve avant de déposer le recours.');
  await pool.query(`UPDATE verifications SET status='reanalysis', appealed=true, failures=0, updated_at=now() WHERE id=$1`, [v.id]);
  await queue('analysis').add('run', { id: v.id }, { jobId: `${v.id}-appel`, attempts: 3 });
}
