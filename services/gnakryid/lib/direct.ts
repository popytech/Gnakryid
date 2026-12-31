/** POST /v1/verifications avec `type` : réponse immédiate, facturée à l'entreprise cliente. */
import { z } from 'zod';
import { fail, type ApiClient } from './api';
import { one } from './db';
import { Refus, verifyIdentity } from './identity';
import { nextPrice, PLANS } from './plans';
import { counter } from './queue';
import { imageFrom } from './remote-image';
import { e164 } from './relay';

const image = z.string().min(10).max(15_000_000);
export const DirectBody = z.object({
  type: z.enum(['individu', 'entreprise']), telephone: z.string().min(8).max(25),
  piece: image, photo: image, piece_verso: image.optional(), rccm: image.optional(),
}).refine((b) => b.type === 'individu' || b.rccm, { message: 'rccm obligatoire pour une entreprise' });

const answer = (row: any) => ({
  id: row.id, type: row.type, statut: row.status === 'verified' ? 'verifie' : row.status === 'refused' ? 'refuse' : 'en_cours',
  identite_correspond: row.matches ?? false, ...(row.reason ? { motif: row.reason } : {}),
});

export async function direct(client: ApiClient, key: string | null, raw: unknown) {
  const body = DirectBody.safeParse(raw);
  if (!body.success) return fail(400, 'invalid_body', 'Champs attendus : type, telephone, piece, photo (et rccm pour une entreprise).');
  const b = body.data;
  const phone = e164(b.telephone);
  if (!phone) return fail(400, 'invalid_phone', 'Numéro au format international attendu (+224…).');
  if ((await counter.hit(`api:${client.id}`, 60)) > 30) return fail(429, 'rate_limited', 'Trop de demandes : 30 par minute.');

  if (key) {
    const seen = await one('SELECT * FROM identity_checks WHERE api_client_id=$1 AND idempotency_key=$2', [client.id, key]);
    if (seen) return Response.json(answer(seen));
  }
  const c = (await one(
    `SELECT c.owner_user_id, c.plan,
      (SELECT count(*)::int FROM identity_checks WHERE api_client_id=c.id AND status<>'error') AS total,
      (SELECT count(*)::int FROM identity_checks WHERE api_client_id=c.id AND status<>'error' AND created_at>=date_trunc('month',now())) AS month
     FROM api_clients c WHERE c.id=$1`, [client.id]))!;
  // Les produits GNAKRY (sans propriétaire) ne sont pas facturés.
  const price = c.owner_user_id ? nextPrice(b.type, c.total, c.month, c.plan) : 0;
  if (price > 0 && !c.plan) return fail(402, 'quota_exceeded', `Vos vérifications offertes sont utilisées. Choisissez un forfait (${PLANS.map((p) => p.name).join(', ')}) ou activez le paiement à l’unité.`);

  try {
    const row = await verifyIdentity({
      type: b.type, front: await imageFrom(b.piece), back: b.piece_verso ? await imageFrom(b.piece_verso) : undefined,
      photo: await imageFrom(b.photo), rccm: b.rccm ? await imageFrom(b.rccm) : undefined,
      phone, clientId: client.id, price, idempotencyKey: key,
    });
    if (row.status === 'error') return fail(503, 'unavailable', row.reason);
    return Response.json(answer(row), { status: 201 });
  } catch (e) {
    if (e instanceof Refus) return fail(422, 'unusable_file', e.message);
    if ((e as { code?: string }).code === '23505') return fail(409, 'duplicate_request', 'Cette demande est déjà en cours.');
    throw e;
  }
}
