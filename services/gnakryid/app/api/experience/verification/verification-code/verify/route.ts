/** Vérification d'un code : cinq essais, puis il faut en demander un nouveau. */
import { sha256 } from '@/lib/crypto';
import { forward, refusal } from '@/lib/forward';
import { counter } from '@/lib/queue';

export async function POST(request: Request) {
  const body = await request.text();
  let id = '';
  try { id = String(JSON.parse(body).verificationId); } catch { return refusal('Requête invalide.'); }
  if ((await counter.hit(`code:try:${sha256(id)}`, 900)) > 5) return refusal('Trop d’essais. Demandez un nouveau code.');
  return forward(request, '/verification/verification-code/verify', body);
}
