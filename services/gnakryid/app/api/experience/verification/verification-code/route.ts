/** Envoi d'un code : une minute minimum entre deux envois vers un même contact. */
import { sha256 } from '@/lib/crypto';
import { forward, refusal } from '@/lib/forward';
import { redis } from '@/lib/queue';

export async function POST(request: Request) {
  const body = await request.text();
  let contact = '';
  try { contact = String(JSON.parse(body).identifier.value).toLowerCase(); } catch { return refusal('Requête invalide.'); }
  const key = `code:wait:${sha256(contact)}`;
  if (!(await redis().set(key, '1', 'EX', 60, 'NX'))) return refusal('Patientez une minute avant de demander un nouveau code.');
  const res = await forward(request, '/verification/verification-code', body);
  if (!res.ok) await redis().del(key);
  return res;
}
