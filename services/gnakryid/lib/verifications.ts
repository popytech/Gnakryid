import { z } from 'zod';
import { token } from './crypto';
import { audit, one, pool } from './db';

export const CreateBody = z.object({
  external_id: z.string().min(1).max(100),
  gnakry_id: z.string().max(100).optional(),
  return_url: z.string().url().max(500).optional(),
  business_name: z.string().max(200).optional(),
});

/** Idempotency-Key obligatoire : même clé, même vérification. */
export async function createVerification(clientId: string, key: string, body: z.infer<typeof CreateBody>) {
  const c = await pool.connect();
  try {
    await c.query('BEGIN');
    await c.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`${clientId}:${key}`]);
    const seen = (await c.query('SELECT verification_id FROM idempotency WHERE api_client_id=$1 AND key=$2', [clientId, key])).rows[0];
    let id: string = seen?.verification_id;
    if (!id) {
      id = `ver_${token(12)}`;
      const owner = body.gnakry_id ? (await c.query('SELECT id FROM users WHERE id=$1', [body.gnakry_id])).rows[0]?.id : null;
      await c.query('INSERT INTO verifications (id,api_client_id,external_id,return_url,owner_user_id) VALUES ($1,$2,$3,$4,$5)',
        [id, clientId, body.external_id, body.return_url ?? null, owner ?? null]);
      await c.query('INSERT INTO idempotency (api_client_id,key,verification_id) VALUES ($1,$2,$3)', [clientId, key, id]);
    }
    await c.query('COMMIT');
    await audit(`api:${clientId}`, 'verification.create', id);
    return (await one('SELECT * FROM verifications WHERE id=$1', [id]))!;
  } catch (e) {
    await c.query('ROLLBACK');
    throw e;
  } finally {
    c.release();
  }
}
