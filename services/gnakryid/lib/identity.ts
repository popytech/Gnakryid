/**
 * Vérification d'identité d'une personne (KYC) et contrôle express d'une entreprise (KYB par API).
 * Entièrement automatique : deux lectures IA, comparaison des visages chez nous, liste de sanctions.
 */
import { readers } from './ai';
import type { Reading } from './ai/types';
import { scan } from './antivirus';
import { encrypt, sha256, token } from './crypto';
import { audit, one, pool } from './db';
import { analyse, FACE_FAIL, FACE_PASS, similarity } from './face';
import { sendNotice } from './notify';
import { PRICE } from './plans';
import { forReading, imageProblem, MAX_BYTES, sniff } from './quality';
import { normalize, reconcile, sameName, DEFAULT_THRESHOLDS } from './rules';
import { screen } from './sanctions';
import { store } from './storage';

export class Refus extends Error {}

export interface CheckInput {
  type: 'individu' | 'entreprise';
  front: Buffer; back?: Buffer; photo: Buffer; rccm?: Buffer;
  phone?: string | null; userId?: string | null; clientId?: string | null;
  price?: number; idempotencyKey?: string | null;
}

const fake = () => process.env.AI_PROVIDER === 'fake' && process.env.NODE_ENV !== 'production';

async function checkFile(data: Buffer, label: string, pdf: boolean) {
  if (!data.length || data.length > MAX_BYTES) throw new Refus(`${label} : fichier vide ou de plus de 10 Mo.`);
  const test = fake() && data.includes('%%GNAKRY-TEST%%');
  const mime = sniff(data) ?? (test ? 'image/jpeg' : null);
  if (!mime || (!pdf && mime === 'application/pdf')) throw new Refus(`${label} : ${pdf ? 'PDF, JPG ou PNG' : 'photo JPG ou PNG'} attendu.`);
  if ((await scan(data)) !== 'clean') throw new Refus(`${label} : fichier refusé par l’antivirus.`);
  if (!test && mime !== 'application/pdf') {
    const problem = await imageProblem(data);
    if (problem) throw new Refus(`${label} : ${problem}`);
  }
  return mime;
}

async function read(data: Buffer, mime: string, expected: string) {
  const file = fake() ? { data, mime } : await forReading(data, mime);
  const [first, second] = readers();
  const [a, b] = await Promise.all([first.read({ ...file, expected }), second.read({ ...file, expected })]);
  const type = expected === 'id_front' && a.document_type === 'passport' ? 'passport' : expected;
  return { type, ...reconcile({ type, a, b }, DEFAULT_THRESHOLDS), tampered: tampered(a, b), signs: [...a.tampering_signs, ...b.tampering_signs] };
}
const tampered = (a: Reading, b: Reading) => a.tampering_signs.length + b.tampering_signs.length > 0;

/** Le visage filmé et celui de la carte tenue doivent correspondre à la pièce envoyée. */
async function faceProblem(front: Buffer, photo: Buffer): Promise<string | null> {
  if (fake()) return null;
  const [held, card] = [await analyse(photo), await analyse(front)];
  if (!held[0]) return 'Votre visage n’est pas détecté sur la photo : reprenez-la face à l’appareil, bien éclairé.';
  if (!held[1]) return 'La pièce n’apparaît pas sur la photo : tenez-la à côté de votre visage, sans reflet.';
  if (!card[0]) return 'Aucun visage lisible sur la pièce envoyée.';
  if (held[0].live < 0.5 || held[0].real < 0.5) return 'La photo ne semble pas prise en direct : photographiez-vous avec votre appareil.';
  const scores = [held[0], held[1]].map((f) => similarity(f.descriptor, card[0].descriptor));
  if (scores.some((s) => s < FACE_FAIL)) return 'Le visage ne correspond pas à la pièce.';
  if (scores.some((s) => s < FACE_PASS)) return 'Ressemblance insuffisante : reprenez la photo, de face et bien éclairée.';
  return null;
}

/** Lève `Refus` si un fichier est inutilisable (rien n'est enregistré ni facturé). Sinon décide. */
export async function verifyIdentity(input: CheckInput) {
  const mimes = {
    front: await checkFile(input.front, 'Pièce', true),
    back: input.back ? await checkFile(input.back, 'Verso', true) : null,
    photo: await checkFile(input.photo, 'Photo avec la pièce', false),
    rccm: input.rccm ? await checkFile(input.rccm, 'RCCM', true) : null,
  };
  if (mimes.front === 'application/pdf') throw new Refus('Pièce : envoyez une photo (JPG ou PNG), pour comparer le visage.');

  const id = `idc_${token(12)}`;
  const files = [] as { kind: string; path: string; mime: string }[];
  for (const [kind, data] of Object.entries({ front: input.front, back: input.back, photo: input.photo, rccm: input.rccm }))
    if (data) files.push({ kind, path: await store(data), mime: mimes[kind as keyof typeof mimes]! });
  await pool.query(
    `INSERT INTO identity_checks (id,user_id,api_client_id,type,phone,files,price_gnf,idempotency_key,delete_after)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,now()+interval '30 days')`,
    [id, input.userId ?? null, input.clientId ?? null, input.type, input.phone ?? null, JSON.stringify(files),
      input.price ?? (input.clientId ? PRICE[input.type] : 0), input.idempotencyKey ?? null]);

  try {
    // Contrôle du visage d'abord : il est local et gratuit. S'il échoue, aucune lecture payante par l'IA.
    const face = await faceProblem(input.front, input.photo);
    const doc = face ? null : await read(input.front, mimes.front, 'id_front');
    const reasons: string[] = [];
    if (doc?.problem) reasons.push(doc.problem);
    if (doc?.tampered) reasons.push('La pièce présente des traces possibles de modification.');
    const { full_name: name, id_number: number, expiry_date: expiry } = (doc?.values ?? {}) as Partial<Record<string, string>>;
    if (expiry && !(new Date(expiry) > new Date())) reasons.push('Votre pièce d’identité est expirée.');
    if (face) reasons.push(face);
    if (name && (await screen([{ name }])).some((s) => s.match === 'confirmed')) reasons.push('La vérification ne peut pas être acceptée.');

    const numberHash = number ? sha256(normalize(number).replace(/ /g, '')) : null;
    if (numberHash && input.userId && await one(
      `SELECT 1 FROM identity_checks WHERE status='verified' AND details->>'numberHash'=$1 AND user_id IS DISTINCT FROM $2 AND user_id IS NOT NULL`,
      [numberHash, input.userId])) reasons.push('Cette pièce est déjà utilisée par un autre compte.');

    if (!face && input.type === 'entreprise' && input.rccm) {
      const rccm = await read(input.rccm, mimes.rccm!, 'rccm');
      if (rccm.problem) reasons.push(`RCCM : ${rccm.problem}`);
      else if (name && !sameName(rccm.values.director_name ?? '', name)) reasons.push('Le dirigeant inscrit au RCCM n’est pas la personne de la pièce.');
    }

    const ok = reasons.length === 0;
    await pool.query(
      `UPDATE identity_checks SET status=$2, matches=$3, reason=$4, full_name=$5, id_number_enc=$6, id_number_last=$7,
       expires_on=$8, details=$9 WHERE id=$1`,
      [id, ok ? 'verified' : 'refused', ok, reasons.join(' ') || null, name ?? null,
        number ? encrypt(Buffer.from(number)) : null, number?.slice(-4) ?? null,
        expiry && !Number.isNaN(Date.parse(expiry)) ? expiry : null, JSON.stringify({ numberHash, face: face ? 'failed' : 'passed', tampering: doc?.signs })]);
  } catch (error) {
    await pool.query(`UPDATE identity_checks SET status='error', price_gnf=0, idempotency_key=NULL, reason=$2 WHERE id=$1`,
      [id, 'La vérification est momentanément indisponible. Réessayez dans quelques minutes.']);
    console.error('vérification d’identité', id, (error as Error).message);
  }
  const row = (await one('SELECT * FROM identity_checks WHERE id=$1', [id]))!;
  await audit(input.userId ?? `api:${input.clientId}`, `identity.${row.status}`, id);
  if (row.status !== 'error') {
    const message = row.status === 'verified' ? 'Votre identité est vérifiée.' : `Votre vérification est refusée. ${row.reason}`;
    const user = input.userId ? await one('SELECT phone, email FROM users WHERE id=$1', [input.userId]) : { phone: input.phone };
    if (user) await sendNotice(user, 'GNAKRY ID', message).catch(() => undefined);
  }
  return row;
}

export type IdentityState = 'none' | 'processing' | 'verified' | 'refused';
export async function identityOf(userId: string) {
  const row = await one(
    `SELECT id,status,reason,full_name,id_number_last,expires_on,created_at FROM identity_checks
     WHERE user_id=$1 AND status<>'error'
     ORDER BY (status='verified' AND (expires_on IS NULL OR expires_on>now())) DESC, created_at DESC LIMIT 1`, [userId]);
  const expired = row?.expires_on && new Date(row.expires_on) <= new Date();
  return { state: (!row || expired ? 'none' : row.status) as IdentityState, row };
}
