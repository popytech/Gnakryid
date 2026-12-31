import { decrypt, signPayload, token } from './crypto';
import { one, pool, q } from './db';
import { queue } from './queue';

export const EVENTS = ['submitted', 'needs_correction', 'verified', 'rejected', 'expired', 'revoked'] as const;

/** Réponse publique : ni document, ni numéro de pièce, ni selfie, ni détail du score. */
export function publicVerification(v: any) {
  return {
    id: v.id, external_id: v.external_id, business_id: v.business_id, status: v.status, level: v.level,
    verified_at: v.verified_at, expires_at: v.expires_at,
  };
}

export async function emit(apiClientId: string, type: string, data: unknown) {
  const id = `evt_${token(16)}`;
  await pool.query('INSERT INTO webhook_events (id, api_client_id, type, payload) VALUES ($1,$2,$3,$4)', [
    id, apiClientId, type, JSON.stringify({ id, type, created_at: new Date().toISOString(), data }),
  ]);
  // Un essai puis 5 reprises espacées.
  await queue('webhooks').add('deliver', { id }, { jobId: id, attempts: 6, backoff: { type: 'exponential', delay: 30_000 } });
}

export async function emitVerification(verificationId: string, status: string) {
  const v = await one('SELECT * FROM verifications WHERE id=$1', [verificationId]);
  if (v && (EVENTS as readonly string[]).includes(status)) await emit(v.api_client_id, `verification.${status}`, publicVerification(v));
}

export async function emitAccountUpdated(userId: string, changes: Record<string, unknown>) {
  const clients = await q<{ id: string }>(
    `SELECT c.id FROM api_clients c JOIN product_links l ON l.product=c.product WHERE l.user_id=$1 AND c.revoked_at IS NULL`, [userId]);
  for (const c of clients) await emit(c.id, 'account.updated', { gnakry_id: userId, ...changes });
}

export async function deliver(id: string) {
  const e = await one(
    `SELECT e.payload, e.delivered_at, c.webhook_url, c.webhook_secret_enc FROM webhook_events e
     JOIN api_clients c ON c.id=e.api_client_id WHERE e.id=$1`, [id]);
  if (!e || e.delivered_at || !e.webhook_url) return;
  await pool.query('UPDATE webhook_events SET attempts=attempts+1 WHERE id=$1', [id]);
  const body = JSON.stringify(e.payload);
  const secret = decrypt(e.webhook_secret_enc).toString();
  const res = await fetch(e.webhook_url, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
    headers: { 'content-type': 'application/json', 'x-gnakryid-event': id, 'x-gnakryid-signature': signPayload(secret, body) },
    body,
  });
  if (!res.ok) throw new Error(`Webhook refusé (${res.status})`);
  await pool.query('UPDATE webhook_events SET delivered_at=now() WHERE id=$1', [id]);
}
