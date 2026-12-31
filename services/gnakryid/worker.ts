import { Worker } from 'bullmq';
import { one, pool, q, audit } from './lib/db';
import { analyseVerification, notifyOwner, paused } from './lib/pipeline';
import { queue, redis } from './lib/queue';
import { importSanctions } from './lib/sanctions';
import { remove } from './lib/storage';
import { deliver, emitVerification } from './lib/webhooks';

const connection = redis();
new Worker('analysis', (job) => analyseVerification(job.data.id), { connection, concurrency: 2 }).on('failed', (j, e) => console.error('analyse', j?.data.id, e.message));
new Worker('webhooks', (job) => deliver(job.data.id), { connection, concurrency: 5 }).on('failed', (j, e) => console.error('webhook', j?.data.id, e.message));

async function maintenance() {
  // Expiration (12 mois ou pièce d'identité expirée)
  for (const v of await q(`UPDATE verifications SET status='expired', level=NULL, updated_at=now()
      WHERE status='verified' AND expires_at<now() RETURNING id, owner_user_id`)) {
    await emitVerification(v.id, 'expired');
    await notifyOwner(v.owner_user_id, 'expired');
  }
  // Dossiers abandonnés : 30 jours. Selfies : 30 jours après la décision.
  await pool.query(`UPDATE documents d SET delete_after=now() FROM verifications v WHERE v.id=d.verification_id
    AND v.status='draft' AND v.updated_at<now()-interval '30 days' AND d.delete_after IS NULL`);
  for (const d of await q(`SELECT id, path, meta FROM documents WHERE delete_after<=now() AND deleted_at IS NULL`)) {
    await remove(d.path);
    if (d.meta.movedPath) await remove(d.meta.movedPath);
    await pool.query(`UPDATE documents SET deleted_at=now(), meta='{}' WHERE id=$1`, [d.id]);
    await audit('service:retention', 'document.deleted', d.id);
  }
  // Photos des vérifications d'identité : 30 jours.
  for (const c of await q(`SELECT id, files FROM identity_checks WHERE delete_after<=now()`)) {
    const gone = c.files.filter((f: { kind: string }) => f.kind === 'photo');
    for (const f of gone) await remove(f.path);
    await pool.query('UPDATE identity_checks SET files=$2, delete_after=NULL WHERE id=$1', [c.id, JSON.stringify(c.files.filter((f: { kind: string }) => f.kind !== 'photo'))]);
  }
  // Journal des accès : 5 ans.
  const c = await pool.connect();
  try {
    await c.query(`BEGIN; SET LOCAL gnakryid.retention='on'; DELETE FROM audit_logs WHERE created_at<now()-interval '5 years'; COMMIT`);
  } finally { c.release(); }
  // Reprise des dossiers en attente (pause levée, panne d'IA).
  if (!(await paused()).on)
    for (const v of await q(`SELECT id FROM verifications WHERE status IN ('submitted','reanalysis') AND updated_at<now()-interval '2 minutes'`))
      await queue('analysis').add('run', { id: v.id }, { jobId: `${v.id}-${Date.now()}` });
}
new Worker('maintenance', async (job) => {
  if (job.name === 'sanctions') console.log('sanctions importées :', await importSanctions());
  else await maintenance();
}, { connection }).on('failed', (j, e) => console.error('maintenance', j?.name, e.message));

await queue('maintenance').upsertJobScheduler('hourly', { every: 3600_000 }, { name: 'tick' });
await queue('maintenance').upsertJobScheduler('sanctions', { every: 86400_000 }, { name: 'sanctions' });
if (!(await one('SELECT 1 FROM sanctions LIMIT 1'))) await queue('maintenance').add('sanctions', {});
console.log('Worker GNAKRYID prêt.');
