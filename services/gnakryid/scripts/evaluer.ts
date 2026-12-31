/**
 * Mesure la fiabilité sur de vrais dossiers, sans rien écrire en base.
 *   npx tsx --env-file=.env scripts/evaluer.ts <dossiers>
 * Un sous-dossier par cas, contenant dossier.json et les pièces nommées par type
 * (rccm.pdf, nif.jpg, statutes.pdf, id_front.jpg, id_back.jpg ou passport.jpg,
 * held_id.jpg et held_id_moved.jpg pour la photo en direct).
 * dossier.json : { "attendu": "verified" | "needs_correction" | "rejected", "gesture": "turn_left",
 *   "declarantIsDirector": true, "declared": { "name", "activity", "representative", "address" } }
 * Chaque pièce est lue par les deux IA : l'exécution est facturée par Anthropic et OpenAI.
 */
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { readers } from '../lib/ai';
import { pool } from '../lib/db';
import { analyse, judge, type FaceResult } from '../lib/face';
import { thresholds } from '../lib/pipeline';
import { forReading, sniff } from '../lib/quality';
import { decide, type Input } from '../lib/rules';
import { screen } from '../lib/sanctions';

const root = process.argv[2];
if (!root) throw new Error('Usage : npx tsx --env-file=.env scripts/evaluer.ts <dossiers>');
if (process.env.AI_PROVIDER === 'fake') throw new Error('Videz AI_PROVIDER : l’évaluation exige les vraies IA.');

const [first, second] = readers();
const t = await thresholds();
const cases = (await readdir(root, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
let right = 0, wronglyAccepted = 0, wronglyRefused = 0, disagreements = 0, failed = 0;

for (const name of cases) {
  try {
    const dir = path.join(root, name);
    const expected = JSON.parse(await readFile(path.join(dir, 'dossier.json'), 'utf8'));
    const files = new Map<string, Buffer>();
    for (const file of await readdir(dir))
      if (!file.endsWith('.json')) files.set(path.parse(file).name, await readFile(path.join(dir, file)));

    const docs: Input['docs'] = [];
    for (const [type, raw] of files) {
      if (type === 'held_id_moved') continue;
      const mime = sniff(raw);
      if (!mime) throw new Error(`${type} : format non reconnu`);
      const { data, mime: sent } = await forReading(raw, mime);
      const [a, b] = await Promise.all([first.read({ data, mime: sent, expected: type }), second.read({ data, mime: sent, expected: type })]);
      docs.push({ type, a, b });
    }

    let face: FaceResult = { result: 'uncertain', detail: 'Photo en direct absente.' };
    const held = files.get('held_id'), moved = files.get('held_id_moved'), scan = files.get('passport') ?? files.get('id_front');
    if (held && moved && scan) face = judge(await analyse(held), await analyse(moved), await analyse(scan), expected.gesture);

    const sanctions = await screen([{ name: expected.declared.representative }, { name: expected.declared.name }]);
    const outcome = decide({ declared: expected.declared, declarantIsDirector: expected.declarantIsDirector ?? true,
      docs, face: face.result, sanctions, rccmUsedByOther: false, now: new Date() }, t, 0);

    const ok = outcome.decision === expected.attendu;
    if (ok) right++;
    else if (outcome.decision === 'verified') wronglyAccepted++;
    else if (expected.attendu === 'verified') wronglyRefused++;
    if (outcome.disagreement) disagreements++;
    console.log(`${ok ? 'OK ' : 'NON'} ${name} : attendu ${expected.attendu}, obtenu ${outcome.decision} (visage : ${face.result}) ${ok ? '' : outcome.reason}`);
  } catch (error) {
    failed++;
    console.log(`ERR ${name} : ${(error as Error).message}`);
  }
}

const done = cases.length - failed;
const pct = (n: number) => (done ? `${((100 * n) / done).toFixed(1)} %` : '-');
console.log(`\n${done} dossiers mesurés (${failed} en erreur)
Décisions justes      : ${pct(right)}
Acceptés à tort       : ${wronglyAccepted} (${pct(wronglyAccepted)})
Refusés à tort        : ${wronglyRefused} (${pct(wronglyRefused)})
Désaccords des 2 IA   : ${pct(disagreements)}`);
await pool.end();
