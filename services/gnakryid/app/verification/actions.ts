'use server';
import { requireUser } from '@/lib/auth';
import { pool } from '@/lib/db';
import { VIRTUAL_CAMERA } from '@/lib/face';
import { Refus, verifyIdentity } from '@/lib/identity';
import { IDENTITY_CONSENT } from '@/lib/labels';
import { counter } from '@/lib/queue';

export async function submitIdentity(form: FormData): Promise<{ status: 'verified' | 'refused' | 'error' | 'invalid'; reason: string | null }> {
  const user = await requireUser('/verification');
  const invalid = (reason: string) => ({ status: 'invalid' as const, reason });
  const buffer = async (name: string) => {
    const f = form.get(name);
    return f instanceof File && f.size ? Buffer.from(await f.arrayBuffer()) : undefined;
  };
  const [front, back, photo] = [await buffer('front'), await buffer('back'), await buffer('photo')];
  if (form.get('consent') !== 'on') return invalid('Votre accord est nécessaire.');
  if (!front || !photo) return invalid('Il manque la pièce ou la photo.');
  if (VIRTUAL_CAMERA.test(String(form.get('camera') ?? ''))) return invalid('Caméra virtuelle détectée : utilisez la caméra de votre appareil.');
  if ((await counter.hit(`identity:${user.id}`, 86400)) > 5) return invalid('Trop d’essais aujourd’hui. Réessayez demain.');
  await pool.query('INSERT INTO consents (user_id,kind,version,text,product) VALUES ($1,$2,$3,$4,$5)',
    [user.id, 'identity', IDENTITY_CONSENT.version, IDENTITY_CONSENT.text, 'gnakryid']);
  try {
    const row = await verifyIdentity({ type: 'individu', front, back, photo, userId: user.id, phone: user.phone });
    return { status: row.status, reason: row.reason };
  } catch (e) {
    if (e instanceof Refus) return invalid(e.message);
    console.error(e);
    return { status: 'error', reason: 'La vérification est momentanément indisponible. Réessayez dans quelques minutes.' };
  }
}
