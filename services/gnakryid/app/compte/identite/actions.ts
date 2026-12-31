'use server';
import { requireUser } from '@/lib/auth';
import { decrypt } from '@/lib/crypto';
import { audit, one } from '@/lib/db';

/** Numéro en entier : seulement à la demande de la personne, et journalisé. */
export async function revealNumber() {
  const user = await requireUser('/compte/identite');
  const row = await one(`SELECT id, id_number_enc FROM identity_checks WHERE user_id=$1 AND status='verified' ORDER BY created_at DESC LIMIT 1`, [user.id]);
  if (!row?.id_number_enc) return null;
  await audit(user.id, 'identity.number.reveal', row.id);
  return decrypt(row.id_number_enc).toString();
}
