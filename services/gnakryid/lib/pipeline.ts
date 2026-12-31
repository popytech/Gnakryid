/** Analyse d'un dossier : double lecture IA, visage, sanctions, règles, décision. */
import { randomUUID } from 'node:crypto';
import { readers } from './ai';
import { audit, one, pool, q, saveSetting, setting } from './db';
import { analyse, judge, type FaceResult, type Gesture } from './face';
import { sendNotice } from './notify';
import { forReading } from './quality';
import { decide, DEFAULT_THRESHOLDS, sameName, type Doc, type Input, type Outcome, type Thresholds } from './rules';
import { screen } from './sanctions';
import { load } from './storage';
import { emitVerification } from './webhooks';

export const thresholds = async (): Promise<Thresholds> => ({ ...DEFAULT_THRESHOLDS, ...(await setting<Partial<Thresholds>>('thresholds', {})) });
export const paused = () => setting<{ on: boolean; reason?: string }>('pause', { on: false });

const LABELS: Record<string, string> = {
  rccm: 'RCCM', nif: 'NIF', statutes: 'Statuts', id_front: 'Pièce d’identité (recto)', id_back: 'Pièce d’identité (verso)',
  passport: 'Passeport (page photo)', held_id: 'Photo en direct avec la pièce', power: 'Pouvoir signé', address: 'Justificatif d’adresse',
};

async function checkFace(docs: any[]): Promise<FaceResult> {
  const live = docs.find((d) => d.type === 'held_id');
  const scan = docs.find((d) => d.type === 'passport' || d.type === 'id_front');
  if (!live || !scan) return { result: 'uncertain', detail: 'Photo en direct absente.' };
  if (process.env.AI_PROVIDER === 'fake' && process.env.NODE_ENV !== 'production')
    return { result: live.meta.fakeFace ?? 'passed', detail: 'Test.' };
  if (!live.meta.movedPath || scan.mime === 'application/pdf')
    return { result: 'uncertain', detail: scan.mime === 'application/pdf' ? 'La pièce d’identité doit être une photo.' : 'Geste absent.' };
  return judge(await analyse(await load(live.path)), await analyse(await load(live.meta.movedPath)),
    await analyse(await load(scan.path)), live.meta.gesture as Gesture);
}

export async function analyseVerification(id: string) {
  const v = await one(
    `SELECT v.*, b.name, b.activity, b.address, b.rccm AS known_rccm FROM verifications v
     JOIN businesses b ON b.id=v.business_id WHERE v.id=$1`, [id]);
  if (!v || !['submitted', 'reanalysis'].includes(v.status)) return;
  const stop = await paused();
  if (stop.on) throw new Error('Décisions en pause');
  const appeal = v.status === 'reanalysis';
  await pool.query(`UPDATE verifications SET status='processing', updated_at=now() WHERE id=$1`, [id]);
  try {
    await runAnalysis(v, appeal);
  } catch (error) {
    await pool.query(`UPDATE verifications SET status=$2 WHERE id=$1 AND status='processing'`, [id, appeal ? 'reanalysis' : 'submitted']);
    throw error;
  }
}

async function runAnalysis(v: any, appeal: boolean) {
  const run = randomUUID();
  let [first, second] = readers();
  // Recours : la nouvelle analyse est menée par un autre modèle.
  if (appeal && process.env.ANTHROPIC_APPEAL_MODEL && process.env.AI_PROVIDER !== 'fake') {
    const { claudeReader } = await import('./ai/claude');
    first = claudeReader(process.env.ANTHROPIC_APPEAL_MODEL);
  }
  const docs = await q(`SELECT DISTINCT ON (type) * FROM documents WHERE verification_id=$1 AND deleted_at IS NULL
    AND status<>'replaced' ORDER BY type, created_at DESC`, [v.id]);
  const read: (Doc & { documentId: string })[] = [];
  for (const d of docs) {
    const stored = await load(d.path);
    const { data, mime } = process.env.AI_PROVIDER === 'fake' ? { data: stored, mime: d.mime } : await forReading(stored, d.mime);
    await audit('service:analyse', 'document.open', d.id);
    const expected = d.type;
    const [a, b] = await Promise.all([first.read({ data, mime, expected }), second.read({ data, mime, expected })]);
    read.push({ type: d.type, documentId: d.id, a, b });
  }
  for (const d of read)
    for (const field of new Set([...d.a.fields, ...d.b.fields].map((f) => f.name))) {
      const a = d.a.fields.find((f) => f.name === field), b = d.b.fields.find((f) => f.name === field);
      await pool.query(
        `INSERT INTO extractions (decision_run,document_id,field,value,confidence,value_b,confidence_b,zone,model_a,model_b)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
        [run, d.documentId, field, a?.value, a?.confidence, b?.value, b?.confidence, a?.zone ?? b?.zone, first.id, second.id]);
    }

  const people = await q(`SELECT full_name, birth_date::text AS birth_date, role FROM persons WHERE business_id=$1`, [v.business_id]);
  const representative = people.find((p) => p.role === 'representative')?.full_name ?? '';
  const face = await checkFace(docs);
  const idRead = read.find((d) => d.type === 'passport' || d.type === 'id_front');
  const birth = idRead?.a.fields.find((f) => f.name === 'birth_date')?.value;
  const sanctions = await screen([
    ...people.map((p) => ({ name: p.full_name, birthDate: p.role === 'representative' ? birth : p.birth_date })),
    { name: v.name },
  ]);
  const rccm = read.find((d) => d.type === 'rccm')?.a.fields.find((f) => f.name === 'rccm_number')?.value ?? null;
  const duplicate = rccm ? await one(
    `SELECT 1 FROM businesses b JOIN verifications x ON x.business_id=b.id
     WHERE b.id<>$1 AND upper(regexp_replace(b.rccm,'[^A-Za-z0-9]','','g'))=upper(regexp_replace($2,'[^A-Za-z0-9]','','g'))
     AND x.status='verified' LIMIT 1`, [v.business_id, rccm]) : null;

  const input: Input = {
    declared: { name: v.name, activity: v.activity ?? '', representative, address: v.address },
    declarantIsDirector: v.declarant_is_director,
    docs: read.map(({ documentId: _, ...d }) => d),
    face: face.result, sanctions, rccmUsedByOther: Boolean(duplicate), now: new Date(),
  };
  const t = await thresholds();
  const outcome = decide(input, t, v.failures);
  await record(v, run, outcome, input, t, [first.id, second.id], face, rccm, appeal);
}

async function record(v: any, run: string, o: Outcome, input: Input, t: Thresholds, models: string[], face: FaceResult, rccm: string | null, appeal: boolean) {
  const silent = (await setting('silent', { on: true })).on; // pilote : l'IA décide sans effet réel
  for (const s of o.signals)
    await pool.query(`INSERT INTO checks (decision_run,verification_id,code,result,points,detail,document_types) VALUES ($1,$2,$3,'alerte',$4,$5,$6)`,
      [run, v.id, s.code, (await import('./rules')).POINTS[s.code], s.detail, s.documents]);
  await pool.query(`INSERT INTO checks (decision_run,verification_id,code,result,detail) VALUES ($1,$2,'face_liveness',$3,$4)`, [run, v.id, face.result, face.detail]);
  await pool.query(`INSERT INTO decisions (id,verification_id,decision,reason,score,rules,models,input,silent) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    [run, v.id, o.decision, o.reason, o.score, JSON.stringify({ signals: o.signals, rejected: o.rejected, missing: o.missing, thresholds: t, disagreement: o.disagreement }),
      JSON.stringify(models), JSON.stringify(input), silent]);

  await pool.query(`UPDATE documents SET status='accepted', reject_reason=NULL WHERE verification_id=$1 AND status<>'replaced'`, [v.id]);
  for (const r of o.rejected)
    await pool.query(`UPDATE documents SET status='rejected', reject_reason=$3 WHERE verification_id=$1 AND type=$2 AND status<>'replaced'`, [v.id, r.type, r.reason]);

  const failures = v.failures + (o.decision === 'verified' ? 0 : 1);
  const message = o.rejected.map((r) => `${LABELS[r.type] ?? r.type} : ${r.reason}`)
    .concat(o.missing.map((m) => `${LABELS[m] ?? m} : pièce à fournir.`)).join('\n') || o.reason;
  await pool.query(
    `UPDATE verifications SET status=$2, score=$3, failures=$4, message=$5, level=$6, verified_at=$7, expires_at=$8,
     appealed=appealed OR $9, updated_at=now() WHERE id=$1`,
    [v.id, o.decision, o.score, failures, message, o.decision === 'verified' ? 'business_standard' : null,
      o.decision === 'verified' ? new Date() : null, o.expiresAt, appeal]);
  if (rccm && o.decision === 'verified') await pool.query('UPDATE businesses SET rccm=$2 WHERE id=$1', [v.business_id, rccm]);
  if (o.decision !== 'needs_correction')
    await pool.query(`UPDATE documents SET delete_after=now()+interval '30 days' WHERE verification_id=$1 AND type='held_id'`, [v.id]);
  await audit('service:analyse', `verification.${o.decision}`, v.id);
  await circuitBreaker(t);
  if (silent) return; // ni webhook ni message pendant le pilote
  await emitVerification(v.id, o.decision);
  await notifyOwner(v.owner_user_id, o.decision);
}

export async function notifyOwner(userId: string | null, status: string) {
  const user = userId ? await one('SELECT email, phone FROM users WHERE id=$1', [userId]) : null;
  if (!user) return;
  const text: Record<string, string> = {
    submitted: 'Votre dossier a bien été reçu. Son analyse commence.',
    needs_correction: 'Une pièce de votre dossier est à renvoyer. Consultez GNAKRY ID.',
    verified: 'Votre entreprise est vérifiée.',
    rejected: 'Votre dossier est refusé. Vous pouvez déposer un recours.',
    expired: 'Votre vérification a expiré. Renouvelez-la sur GNAKRY ID.',
    revoked: 'Votre vérification n’est plus valable.',
  };
  if (text[status]) await sendNotice(user, 'GNAKRY ID : votre vérification', text[status]);
}

/** Taux de refus ou de désaccord hors limites : les décisions se mettent en pause. */
async function circuitBreaker(t: Thresholds) {
  const s = await one(
    `SELECT count(*)::int AS n, avg((decision='rejected')::int)::float AS rejected,
     avg(((rules->>'disagreement')='true')::int)::float AS disagreement
     FROM (SELECT decision, rules FROM decisions ORDER BY created_at DESC LIMIT $1) d`, [t.breakerSample]);
  if (s && s.n >= t.breakerSample && (s.rejected > t.maxRejectRate || s.disagreement > t.maxDisagreementRate)) {
    await saveSetting('pause', { on: true, reason: 'Pause automatique : taux de refus ou de désaccord hors limites.' });
    await audit('service:analyse', 'decisions.paused');
  }
}

export { sameName };
