/** Parcours complet sur la base de TEST, lecteur factice : npx tsx --env-file=.env scripts/e2e.ts */
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { scan } from '../lib/antivirus';
import { issueClient } from '../lib/clients';
import { verifyPayload } from '../lib/crypto';
import { one, pool, q, saveSetting } from '../lib/db';
import * as dossier from '../lib/dossier';
import { analyseVerification } from '../lib/pipeline';
import { queue, redis } from '../lib/queue';
import { createVerification } from '../lib/verifications';
import { deliver, publicVerification } from '../lib/webhooks';

if (process.env.AI_PROVIDER !== 'fake') throw new Error('AI_PROVIDER=fake obligatoire');

const received: { body: string; signature: string }[] = [];
const server = createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => { received.push({ body, signature: String(req.headers['x-gnakryid-signature']) }); res.writeHead(204).end(); });
});
await new Promise<void>((r) => server.listen(3499, r));

const run = Date.now();
const user = `test-${run}`;
await pool.query('INSERT INTO users (id,email,name) VALUES ($1,$2,$3)', [user, `${user}@gnakry.local`, 'Mamadou Diallo']);
await saveSetting('silent', { on: false });
await saveSetting('pause', { on: false });
const { secret } = await issueClient('e2e', 'e2e', 'http://localhost:3499/hook');
const client = (await one(`SELECT id FROM api_clients WHERE product='e2e'`))!;

const fichier = (type: string, fields: Record<string, string>) =>
  Buffer.from(`%PDF-1.4 ${run} ${type} %%GNAKRY-TEST%%${JSON.stringify({
    document_type: type, type_confidence: 1, readable: true, tampering_signs: [],
    fields: Object.entries(fields).map(([name, value]) => ({ name, value, confidence: 0.98, zone: 'p1' })),
  })}`);
const identity = { full_name: 'Mamadou Diallo', id_number: 'GN123', expiry_date: '2031-05-01' };
const company = `Sahel Services ${run} SARL`;

async function parcours(nifName: string) {
  const key = `${run}-${nifName}`;
  const body = { external_id: key, gnakry_id: user };
  const created = await createVerification(client.id, key, body);
  assert.equal((await createVerification(client.id, key, body)).id, created.id, 'idempotence');
  const id = created.id;
  let v = await dossier.ownVerification(id, user);
  await assert.rejects(dossier.addDocument(v, user, 'nif', fichier('nif', {})), /accord/);
  await dossier.consent(id, user, 'e2e', 'data');
  await dossier.consent(id, user, 'e2e', 'selfie');
  await dossier.saveBusiness(v, user, { name: company, legal_form: 'SARL', activity: 'Vente de matériel informatique', address: 'Kaloum, Conakry',
    monthly_volume: 1000000, representative: 'Mamadou Diallo', director: 'oui', owners: 'Mamadou Diallo:100' });
  v = await dossier.ownVerification(id, user);
  const docs = {
    rccm: { rccm_number: `GN.KAL.${run}.${nifName.length}`, company_name: company, director_name: 'Mamadou Diallo', registration_date: '2024-02-01' },
    nif: { nif_number: '123456', company_name: nifName },
    statutes: { company_name: company, manager_name: 'Mamadou Diallo', associates: 'Mamadou Diallo:100%' },
    id_front: identity, id_back: {},
  };
  for (const [type, fields] of Object.entries(docs)) await dossier.addDocument(v, user, type, fichier(type, fields));
  await dossier.addLivePhoto(v, user, fichier('held_id', { full_name: 'Mamadou Diallo', id_number: 'GN123' }), fichier('held_id', {}), 'turn_left', 'Caméra intégrée');
  await dossier.submit(v);
  await analyseVerification(id);
  return (await one('SELECT * FROM verifications WHERE id=$1', [id]))!;
}

const ok = await parcours(company);
assert.equal(ok.status, 'verified', ok.message);
assert.deepEqual(Object.keys(publicVerification(ok)).sort(), ['business_id', 'expires_at', 'external_id', 'id', 'level', 'status', 'verified_at']);
const ko = await parcours('Une Autre Société');
assert.equal(ko.status, 'needs_correction', ko.message);

for (const e of await q('SELECT id FROM webhook_events WHERE api_client_id=$1 AND delivered_at IS NULL', [client.id])) await deliver(e.id);
assert.ok(received.some((r) => r.body.includes('verification.verified')));
assert.ok(received.every((r) => verifyPayload(secret, r.body, r.signature)), 'signature');

// Fichier de test standard EICAR (inoffensif) : ClamAV doit le signaler.
assert.equal(await scan(Buffer.from('X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*')), 'infected');
await assert.rejects(pool.query('DELETE FROM audit_logs'), 'journal en ajout seul');

await saveSetting('silent', { on: true });
for (const name of ['analysis', 'webhooks'] as const) await queue(name).obliterate({ force: true });
console.log(`Parcours complet : OK (${received.length} webhooks reçus)`);
server.close();
await redis().quit();
await pool.end();
