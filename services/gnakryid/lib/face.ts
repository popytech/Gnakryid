/**
 * Visage et preuve du vivant, construits chez nous (modèles libres @vladmandic/human, exécutés localement).
 * Aucune image ne sort du serveur.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import sharp from 'sharp';

export type Gesture = 'turn_left' | 'turn_right' | 'look_up';
export const GESTURES: Record<Gesture, string> = {
  turn_left: 'Tournez la tête vers la gauche',
  turn_right: 'Tournez la tête vers la droite',
  look_up: 'Levez la tête',
};
/** turn > 0 : nez vers la droite de l'image (= gauche de la personne) ; nose : hauteur du nez entre front (0) et menton (1). */
export interface Face { descriptor: number[]; turn: number; nose: number; real: number; live: number; area: number }
export type FaceResult = { result: 'passed' | 'failed' | 'uncertain'; detail: string };

/** fetch de Node ne lit pas file:// : on sert uniquement les fichiers du dossier des modèles. */
function serveModels(base: string, dir: string) {
  const original = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith(base)) return original(input, init);
    return new Response(await readFile(path.join(dir, path.basename(url))));
  };
}

let engine: Promise<any> | null = null;
async function human() {
  return (engine ??= (async () => {
    const require = createRequire(import.meta.url);
    const tf = require('@tensorflow/tfjs');
    const wasm = require('@tensorflow/tfjs-backend-wasm');
    // Le paquet n'exporte pas son package.json : chemin depuis la racine du service.
    const modules = path.join(process.cwd(), 'node_modules');
    const dir = path.join(modules, '@vladmandic', 'human');
    wasm.setWasmPaths(path.join(modules, '@tensorflow', 'tfjs-backend-wasm', 'dist') + path.sep);
    await tf.setBackend('wasm');
    await tf.ready();
    const Human = require(/* turbopackIgnore: true */ path.join(dir, 'dist', 'human.node-wasm.js')).Human;
    const models = path.join(dir, 'models');
    const modelBasePath = `file://${models.replace(/\\/g, '/')}/`;
    serveModels(modelBasePath, models);
    const h = new Human({
      backend: 'wasm',
      modelBasePath,
      face: { enabled: true, detector: { maxDetected: 3, rotation: true, minConfidence: 0.2 }, mesh: { enabled: true }, description: { enabled: true },
        antispoof: { enabled: true }, liveness: { enabled: true }, emotion: { enabled: false }, iris: { enabled: false } },
      body: { enabled: false }, hand: { enabled: false }, object: { enabled: false }, gesture: { enabled: false },
    });
    await h.load();
    return h;
  })());
}

function pose(mesh: number[][] | undefined) {
  if (!mesh || mesh.length < 455) return { turn: 0, nose: 0.5 };
  const nose = mesh[1], left = mesh[234], right = mesh[454], top = mesh[10], chin = mesh[152];
  const width = Math.hypot(right[0] - left[0], right[1] - left[1]) || 1;
  return { turn: (nose[0] - (left[0] + right[0]) / 2) / width, nose: (nose[1] - top[1]) / (chin[1] - top[1] || 1) };
}

export function gestureDone(gesture: Gesture, before: Face, after: Face) {
  const turn = after.turn - before.turn;
  if (gesture === 'turn_left') return turn > 0.08;
  if (gesture === 'turn_right') return turn < -0.08;
  return before.nose - after.nose > 0.035;
}

export async function analyse(image: Buffer): Promise<Face[]> {
  const h = await human();
  const { data, info } = await sharp(image).rotate().resize(1920, 1920, { fit: 'inside', withoutEnlargement: true })
    .removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const tensor = h.tf.tensor3d(new Uint8Array(data), [info.height, info.width, 3], 'int32');
  try {
    const res = await h.detect(tensor);
    return res.face
      .map((f: any) => ({ descriptor: Array.from(f.embedding ?? []) as number[], ...pose(f.mesh), real: f.real ?? 0, live: f.live ?? 0, area: f.box[2] * f.box[3] }))
      .sort((a: Face, b: Face) => b.area - a.area);
  } finally {
    h.tf.dispose(tensor);
  }
}

/** Même calcul que human.match.similarity (réglages par défaut), sans charger le moteur. */
export function similarity(a: number[], b: number[]) {
  if (!a.length || a.length !== b.length) return 0;
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += (a[i] - b[i]) ** 2;
  return Math.max(0, Math.min(1, (1 - Math.sqrt(sum * 25) / 100 - 0.2) / 0.6));
}

/** Ressemblance avec la photo de la pièce : en dessous de FAIL refus, au-dessus de PASS accepté, doute entre les deux. */
export const FACE_FAIL = 0.42, FACE_PASS = 0.48;

/**
 * frames[0] : visage de face avec la pièce ; frames[1] : après le geste demandé.
 * La pièce tenue apparaît comme un second visage, plus petit.
 */
export function judge(held: Face[], moved: Face[], scanned: Face[], gesture: Gesture): FaceResult {
  const fail = (detail: string): FaceResult => ({ result: 'failed', detail });
  const doubt = (detail: string): FaceResult => ({ result: 'uncertain', detail });
  if (!held[0] || !moved[0]) return doubt('Visage non détecté.');
  if (!held[1]) return doubt('La photo de la pièce tenue n’est pas visible.');
  if (!scanned[0]) return doubt('Aucun visage sur la pièce scannée.');
  const [live, card] = held;
  if (!gestureDone(gesture, live, moved[0])) return fail('Le geste demandé n’a pas été effectué.');
  if (similarity(live.descriptor, moved[0].descriptor) < 0.5) return fail('La personne a changé entre les deux prises.');
  if (live.live < 0.5 || live.real < 0.5) return doubt('La personne ne semble pas filmée en direct.');
  const scores = [similarity(live.descriptor, scanned[0].descriptor), similarity(card.descriptor, scanned[0].descriptor)];
  if (scores.some((s) => s < FACE_FAIL)) return fail('Le visage ne correspond pas à la pièce.');
  if (scores[0] < FACE_PASS || scores[1] < FACE_PASS) return doubt('Ressemblance insuffisante avec la pièce.');
  return { result: 'passed', detail: 'Même personne, même pièce, geste effectué.' };
}

export const VIRTUAL_CAMERA = /obs|virtual|manycam|snap camera|droidcam|xsplit|camo|splitcam|e2esoft/i;
