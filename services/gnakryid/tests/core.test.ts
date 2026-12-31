import assert from 'node:assert/strict';
import { test } from 'node:test';

process.env.GNAKRYID_ENCRYPTION_KEY = 'a'.repeat(64);
process.env.GNAKRYID_LINK_SECRET = 'lien-de-test';

const { decide, DEFAULT_THRESHOLDS: T } = await import('../lib/rules');
const { decrypt, encrypt, signPayload, verifyPayload } = await import('../lib/crypto');
const { checkLink, signedLink } = await import('../lib/storage');
const { channelFor, relay, DEFAULT_CHANNELS } = await import('../lib/relay');
const { matchName, parseUnList } = await import('../lib/sanctions');
const { judge } = await import('../lib/face');
const { publicVerification } = await import('../lib/webhooks');

const F = (o: Record<string, string>, confidence = 0.98) => Object.entries(o).map(([name, value]) => ({ name, value, confidence, zone: 'p1' }));
const doc = (type: string, fields: Record<string, string>, extra: any = {}) => {
  const r = { document_type: type as any, type_confidence: 1, readable: true, fields: F(fields), tampering_signs: [] as string[], ...extra };
  return { type, a: r, b: structuredClone(r) };
};
const identity = { full_name: 'Mamadou Diallo', id_number: 'GN123', expiry_date: '2031-05-01' };
const good = () => ({
  declared: { name: 'Sahel Services SARL', activity: 'Vente de matériel informatique', representative: 'DIALLO Mamadou' },
  declarantIsDirector: true,
  docs: [
    doc('rccm', { rccm_number: 'GN.KAL.2024.B.1', company_name: 'Sahel Services SARL', director_name: 'Mamadou Diallo', registration_date: '2024-02-01' }),
    doc('nif', { nif_number: '123456', company_name: 'SAHEL SERVICES SARL' }),
    doc('statutes', { company_name: 'Sahel Services SARL', manager_name: 'Mamadou Diallo', associates: 'Mamadou Diallo:100%' }),
    doc('id_front', identity), doc('id_back', {}), doc('held_id', { full_name: 'Mamadou Diallo', id_number: 'GN123' }),
  ],
  face: 'passed' as const, sanctions: [] as any[], rccmUsedByOther: false, now: new Date('2027-01-15T10:00:00Z'),
});

test('dossier concordant : vérifié pour 12 mois', () => {
  const o = decide(good(), T, 0);
  assert.equal(o.decision, 'verified', o.reason);
  assert.equal(o.score, 0);
  assert.equal(o.expiresAt?.slice(0, 10), '2028-01-15');
});
test('expiration avancée par la pièce d’identité', () => {
  const i = good();
  i.docs[3] = doc('id_front', { ...identity, expiry_date: '2027-03-01' });
  assert.equal(decide(i, T, 0).expiresAt?.slice(0, 10), '2027-03-01');
});
test('donnée différente : la pièce est rejetée, puis refus au 3e échec', () => {
  const i = good();
  i.docs[1] = doc('nif', { nif_number: '123456', company_name: 'Autre Société' });
  const o = decide(i, T, 0);
  assert.equal(o.decision, 'needs_correction');
  assert.ok(o.rejected.some((r) => r.type === 'nif'));
  assert.equal(decide(i, T, 2).decision, 'rejected');
});
test('désaccord des deux modèles : illisible, jamais validé', () => {
  const i = good();
  i.docs[0].b.fields[0].value = 'GN.KAL.2024.B.7';
  const o = decide(i, T, 0);
  assert.equal(o.decision, 'needs_correction');
  assert.ok(o.disagreement);
});
test('champ lu par un seul modèle : redemandé', () => {
  const i = good();
  i.docs[0].b.fields.shift();
  assert.equal(decide(i, T, 0).decision, 'needs_correction');
});
test('sanction confirmée, visage douteux, RCCM réutilisé', () => {
  assert.equal(decide({ ...good(), sanctions: [{ name: 'x', match: 'confirmed' }] }, T, 0).decision, 'rejected');
  assert.equal(decide({ ...good(), face: 'uncertain' }, T, 0).decision, 'needs_correction');
  const dup = decide({ ...good(), rccmUsedByOther: true, face: 'failed' }, T, 0);
  assert.equal(dup.score, 70);
  assert.equal(dup.decision, 'rejected');
});
test('pièce manquante ou expirée : jamais validé', () => {
  const i = good();
  i.docs.pop();
  assert.notEqual(decide(i, T, 0).decision, 'verified');
  const j = good();
  j.docs[3] = doc('id_front', { ...identity, expiry_date: '2026-01-01' });
  assert.notEqual(decide(j, T, 0).decision, 'verified');
});

test('chiffrement, lien de 5 minutes, signature des webhooks', () => {
  assert.equal(decrypt(encrypt(Buffer.from('secret'))).toString(), 'secret');
  const u = new URL(signedLink('d1', 'u1', 0), 'http://x');
  const args = ['d1', 'u1', Number(u.searchParams.get('exp')), u.searchParams.get('sig')!] as const;
  assert.ok(checkLink(...args, 200_000));
  assert.ok(!checkLink(...args, 301_000));
  assert.ok(!checkLink('d2', 'u1', args[2], args[3], 0));
  const h = signPayload('s', '{}', 0);
  assert.ok(verifyPayload('s', '{}', h, 299_000));
  assert.ok(!verifyPayload('s', '{}', h, 301_000));
  assert.ok(!verifyPayload('autre', '{}', h, 0));
});
test('canal du code selon le pays et limites d’envoi', async () => {
  assert.equal(channelFor('sms', '+224620000000', DEFAULT_CHANNELS), 'sms');
  assert.equal(channelFor('sms', '+33600000000', DEFAULT_CHANNELS), null);
  const seen = new Map<string, number>();
  const counter = { async hit(k: string) { seen.set(k, (seen.get(k) ?? 0) + 1); return seen.get(k)!; } };
  const sent: unknown[] = [];
  const send = async (x: unknown) => void sent.push(x);
  for (let i = 0; i < 5; i++) await relay({ to: '224620000000', type: 'sms', code: '1234' }, counter, DEFAULT_CHANNELS, send);
  await assert.rejects(relay({ to: '+224620000000', type: 'sms', code: '1234' }, counter, DEFAULT_CHANNELS, send), { status: 429 });
  await assert.rejects(relay({ to: '+33600000000', type: 'sms', code: '1234' }, counter, DEFAULT_CHANNELS, send), { status: 422 });
  assert.equal(sent.length, 5);
});
test('sanctions : liste ONU et comparaison nom + naissance', () => {
  const [e] = parseUnList('<X><INDIVIDUAL><DATAID>1</DATAID><FIRST_NAME>Ali</FIRST_NAME><SECOND_NAME>Ben Omar</SECOND_NAME><INDIVIDUAL_DATE_OF_BIRTH><DATE>1970-01-02</DATE></INDIVIDUAL_DATE_OF_BIRTH></INDIVIDUAL></X>');
  const entry = { name: e.name, aliases: e.aliases, birth_dates: e.birthDates };
  assert.equal(matchName({ name: 'Ben Omar Ali', birthDate: '1970-01-02' }, entry), 'confirmed');
  assert.equal(matchName({ name: 'Ali Ben Omar' }, entry), 'possible');
  assert.equal(matchName({ name: 'Mamadou Diallo' }, entry), null);
});
test('visage : geste, même personne, pièce', () => {
  const me = Array(32).fill(0.1), other = Array(32).fill(5);
  const face = (d: number[], turn = 0) => ({ descriptor: d, turn, nose: 0.55, real: 0.9, live: 0.9, area: 100 });
  const ok = [face(me), face(me)];
  assert.equal(judge(ok, [face(me, 0.2)], [face(me)], 'turn_left').result, 'passed');
  assert.equal(judge(ok, [face(me, 0)], [face(me)], 'turn_left').result, 'failed');
  assert.equal(judge(ok, [face(me, 0.2)], [face(me)], 'turn_right').result, 'failed', 'mauvais sens');
  assert.equal(judge(ok, [{ ...face(me), nose: 0.48 }], [face(me)], 'look_up').result, 'passed');
  assert.equal(judge(ok, [face(me, 0.2)], [face(other)], 'turn_left').result, 'failed');
  assert.equal(judge([face(me)], [face(me, 0.2)], [face(me)], 'turn_left').result, 'uncertain');
});
test('réponse API : aucun document, numéro, score', () => {
  const out = publicVerification({ id: 'v', external_id: 'm', status: 'verified', score: 3, message: 'x', owner_user_id: 'u' });
  assert.deepEqual(Object.keys(out).filter((k) => ['score', 'message', 'owner_user_id'].includes(k)), []);
});
