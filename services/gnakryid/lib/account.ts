/** Actions de l'espace « Mon compte ». */
import sharp from 'sharp';
import { z } from 'zod';
import { product } from './products';
import { remove, store } from './storage';
import { checkTotp } from './totp';
import { sha256, signPayload, decrypt, token } from './crypto';
import { audit, one, pool, q } from './db';
import { manage } from './logto';
import { sendNotice } from './notify';
import { e164 } from './relay';
import { counter } from './queue';
import { emitAccountUpdated } from './webhooks';
import type { User } from './auth';

export class Refus extends Error {}

export async function updateProfile(user: User, name: string, locale: string) {
  const data = z.object({ name: z.string().trim().min(2).max(120), locale: z.enum(['fr']) }).parse({ name, locale });
  await manage('PATCH', `/users/${user.id}`, { name: data.name });
  await pool.query('UPDATE users SET name=$2, locale=$3 WHERE id=$1', [user.id, data.name, data.locale]);
  await emitAccountUpdated(user.id, { name: data.name });
  await audit(user.id, 'account.profile');
}

const contact = (kind: 'email' | 'phone', raw: string) => {
  const value = kind === 'email' ? z.string().email().parse(raw.trim().toLowerCase()) : e164(raw);
  if (!value) throw new Refus('Numéro invalide : utilisez le format international (+224…).');
  return value;
};
const payload = (kind: 'email' | 'phone', value: string) => (kind === 'email' ? { email: value } : { phone: value.slice(1) });

/** Changement de contact : d'abord un code sur un canal déjà vérifié, puis un code sur le nouveau. */
export async function requestContactCodes(user: User, kind: 'email' | 'phone', raw: string) {
  const value = contact(kind, raw);
  const current = user.phone ? (['phone', user.phone] as const) : (['email', user.email!] as const);
  if ((await counter.hit(`contact:${user.id}`, 3600)) > 5) throw new Refus('Trop de demandes. Réessayez dans une heure.');
  await manage('POST', '/verification-codes', payload(current[0], current[1]));
  await manage('POST', '/verification-codes', payload(kind, value));
}

export async function confirmContact(user: User, kind: 'email' | 'phone', raw: string, currentCode: string, newCode: string) {
  const value = contact(kind, raw);
  if ((await counter.hit(`contact-try:${user.id}`, 600)) > 5) throw new Refus('Trop d’essais. Redemandez des codes plus tard.');
  const current = user.phone ? (['phone', user.phone] as const) : (['email', user.email!] as const);
  try {
    await manage('POST', '/verification-codes/verify', { ...payload(current[0], current[1]), verificationCode: currentCode.trim() });
    await manage('POST', '/verification-codes/verify', { ...payload(kind, value), verificationCode: newCode.trim() });
  } catch {
    throw new Refus('Code incorrect ou expiré.');
  }
  await manage('PATCH', `/users/${user.id}`, kind === 'email' ? { primaryEmail: value } : { primaryPhone: value.slice(1) });
  const old = { email: user.email, phone: user.phone };
  await pool.query(
    kind === 'email' ? 'UPDATE users SET email=$2, email_verified_at=now() WHERE id=$1' : 'UPDATE users SET phone=$2, phone_verified_at=now() WHERE id=$1',
    [user.id, value]);
  await sendNotice(old, 'GNAKRY ID : contact modifié',
    `Votre ${kind === 'email' ? 'adresse e-mail' : 'numéro'} GNAKRY ID vient d’être modifié. Si ce n’est pas vous, contactez le support.`);
  await emitAccountUpdated(user.id, { [kind]: value });
  await audit(user.id, `account.${kind}`);
}

export async function closeAllSessions(userId: string) {
  await pool.query('UPDATE sessions SET ended_at=now() WHERE user_id=$1 AND ended_at IS NULL', [userId]);
  const { sessions = [] } = (await manage(`GET`, `/users/${userId}/sessions`)) ?? {};
  for (const s of sessions) await manage('DELETE', `/users/${userId}/sessions/${s.payload?.uid ?? s.id}?revokeGrantsTarget=all`);
  await audit(userId, 'sessions.revoke_all');
}

export async function addBusiness(userId: string, name: string) {
  const value = z.string().trim().min(2).max(200).parse(name);
  const b = (await one('INSERT INTO businesses (name) VALUES ($1) RETURNING id', [value]))!;
  await pool.query(`INSERT INTO memberships (user_id,business_id,role) VALUES ($1,$2,'owner')`, [userId, b.id]);
  await audit(userId, 'business.create', b.id);
}

async function canManage(userId: string, businessId: string) {
  const m = await one(`SELECT 1 FROM memberships WHERE user_id=$1 AND business_id=$2 AND role IN ('owner','admin')`, [userId, businessId]);
  if (!m) throw new Refus('Vous ne gérez pas cette entreprise.');
}

export async function invite(user: User, businessId: string, email: string, role: string) {
  await canManage(user.id, businessId);
  const data = z.object({ email: z.string().email(), role: z.enum(['admin', 'member']) }).parse({ email: email.trim().toLowerCase(), role });
  const secret = token(32);
  await pool.query(`INSERT INTO invitations (business_id,email,role,token_hash,expires_at) VALUES ($1,$2,$3,$4,now()+interval '7 days')`,
    [businessId, data.email, data.role, sha256(secret)]);
  await sendNotice({ email: data.email }, 'Invitation GNAKRY ID', `${user.name ?? 'Un membre'} vous invite : ${process.env.APP_URL}/invitation/${secret}`);
  await audit(user.id, 'business.invite', businessId);
}

export async function acceptInvitation(user: User, secret: string) {
  if (!user.email) throw new Refus('Ajoutez d’abord une adresse e-mail vérifiée.');
  const i = await one(
    `UPDATE invitations SET accepted_at=now() WHERE token_hash=$1 AND email=$2 AND accepted_at IS NULL AND expires_at>now()
     RETURNING business_id, role`, [sha256(secret), user.email]);
  if (!i) throw new Refus('Invitation invalide, expirée ou destinée à une autre adresse.');
  await pool.query('INSERT INTO memberships (user_id,business_id,role) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [user.id, i.business_id, i.role]);
}

export async function setMemberRole(userId: string, businessId: string, member: string, role: string) {
  await canManage(userId, businessId);
  const value = z.enum(['admin', 'member']).parse(role);
  await pool.query(`UPDATE memberships SET role=$3 WHERE business_id=$1 AND user_id=$2 AND role<>'owner'`, [businessId, member, value]);
  await audit(userId, 'business.role', businessId);
}

export async function exportData(userId: string) {
  const rows = (sql: string) => q(sql, [userId]);
  return {
    compte: await one('SELECT id,email,phone,name,locale,created_at FROM users WHERE id=$1', [userId]),
    entreprises: await rows('SELECT b.*, m.role FROM businesses b JOIN memberships m ON m.business_id=b.id WHERE m.user_id=$1'),
    produits: await rows('SELECT product, linked_at FROM product_links WHERE user_id=$1'),
    verifications: await rows('SELECT id,status,submitted_at,verified_at,expires_at FROM verifications WHERE owner_user_id=$1'),
    consentements: await rows('SELECT kind,version,text,product,created_at FROM consents WHERE user_id=$1'),
    sessions: await rows('SELECT device,last_seen_at,ended_at FROM sessions WHERE user_id=$1'),
  };
}

/** Chaque produit est interrogé : un seul refus ou silence bloque la suppression. */
export async function deleteAccount(user: User) {
  const products = await q(`SELECT c.product, c.webhook_url, c.webhook_secret_enc FROM product_links l
    LEFT JOIN api_clients c ON c.product=l.product AND c.revoked_at IS NULL WHERE l.user_id=$1`, [user.id]);
  for (const p of products) {
    const body = JSON.stringify({ id: `evt_${token(16)}`, type: 'account.deletion_requested', data: { gnakry_id: user.id } });
    const res = p.webhook_url ? await fetch(p.webhook_url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000), body,
      headers: { 'content-type': 'application/json', 'x-gnakryid-signature': signPayload(decrypt(p.webhook_secret_enc).toString(), body) },
    }).catch(() => null) : null;
    if (!res?.ok) throw new Refus(`Suppression impossible : un solde reste ouvert, ou un produit (${p.product ?? 'inconnu'}) ne répond pas.`);
  }
  await audit(user.id, 'account.delete');
  await manage('DELETE', `/users/${user.id}`);
  await pool.query('DELETE FROM users WHERE id=$1', [user.id]); // les dossiers KYB suivent la durée légale, sans lien au compte
}

export async function setPseudo(userId: string, pseudo: string) {
  const value = z.string().trim().max(40).parse(pseudo);
  await pool.query('UPDATE users SET pseudo=$2 WHERE id=$1', [userId, value || null]);
}

export async function setPhoto(userId: string, data: Buffer) {
  if (!data.length || data.length > 5 * 1024 * 1024) throw new Refus('Image vide ou de plus de 5 Mo.');
  // Réencodée : seuls les pixels sont conservés.
  const small = await sharp(data).rotate().resize(256, 256, { fit: 'cover' }).jpeg({ quality: 85 }).toBuffer()
    .catch(() => { throw new Refus('Envoyez une image JPG ou PNG.'); });
  const old = await one('SELECT photo_path FROM users WHERE id=$1', [userId]);
  await pool.query('UPDATE users SET photo_path=$2 WHERE id=$1', [userId, await store(small)]);
  if (old?.photo_path) await remove(old.photo_path);
}

export async function setTheme(userId: string, theme: string) {
  const value = z.enum(['light', 'dark', 'system']).parse(theme);
  await pool.query('UPDATE users SET theme=$2 WHERE id=$1', [userId, value]);
  return value;
}

export const NOTIFICATIONS = [
  { id: 'news', title: 'Nouveautés produit', text: 'Nouvelles fonctionnalités, annonces produit et événements.', on: true },
  { id: 'tips', title: 'Conseils et formation', text: 'Guides et conseils pour tirer le meilleur des produits GNAKRY.', on: true },
  { id: 'offers', title: 'Recommandations et offres', text: 'Suggestions de produits et offres spéciales choisies pour vous.', on: true },
  { id: 'surveys', title: 'Enquêtes et avis', text: 'Donnez votre avis pour nous aider à améliorer nos produits.', on: false },
] as const;

async function setPreference(userId: string, group: 'notif' | 'channels', key: string, on: boolean) {
  await pool.query(
    `UPDATE users SET preferences = jsonb_set(preferences, ARRAY[$2], COALESCE(preferences->$2,'{}') || jsonb_build_object($3::text, $4::boolean)) WHERE id=$1`,
    [userId, group, key, on]);
}
export async function setNotification(userId: string, id: string, on: boolean) {
  if (!NOTIFICATIONS.some((n) => n.id === id)) throw new Refus('Réglage inconnu.');
  await setPreference(userId, 'notif', id, on);
}

/** Au moins un moyen de recevoir son code doit rester ouvert. */
export async function setChannel(user: User, channel: string, on: boolean) {
  const kind = z.enum(['sms', 'email']).parse(channel);
  const other = kind === 'sms' ? (user.email && user.preferences.channels?.email !== false) : (user.phone && user.preferences.channels?.sms !== false);
  if (!on && !other) throw new Refus(`Ajoutez et activez d’abord ${kind === 'sms' ? 'une adresse e-mail' : 'un numéro'} : il vous faut un moyen de recevoir vos codes.`);
  await setPreference(user.id, 'channels', kind, on);
  await audit(user.id, `account.channel.${kind}.${on ? 'on' : 'off'}`);
}

export const hasTotp = async (userId: string) =>
  ((await manage<any[]>('GET', `/users/${userId}/mfa-verifications`)) ?? []).some((f) => f.type === 'Totp');

export async function enableTotp(user: User, secret: string, code: string) {
  if (!checkTotp(secret, code.trim())) throw new Refus('Code incorrect : vérifiez l’heure de votre téléphone et réessayez.');
  await manage('POST', `/users/${user.id}/mfa-verifications`, { type: 'Totp', secret });
  await audit(user.id, 'account.2fa.on');
  await sendNotice(user, 'GNAKRY ID', 'La double authentification est activée sur votre compte.');
}
export async function disableTotp(user: User) {
  for (const f of (await manage<any[]>('GET', `/users/${user.id}/mfa-verifications`)) ?? [])
    await manage('DELETE', `/users/${user.id}/mfa-verifications/${f.id}`);
  await audit(user.id, 'account.2fa.off');
  await sendNotice(user, 'GNAKRY ID', 'La double authentification est désactivée. Si ce n’est pas vous, contactez le support.');
}

/** Pause : tout est déconnecté ; la prochaine connexion réactive le compte. */
export async function deactivate(userId: string) {
  await pool.query('UPDATE users SET deactivated_at=now() WHERE id=$1', [userId]);
  await closeAllSessions(userId);
  await audit(userId, 'account.deactivate');
}

export const connectedApps = async (userId: string) => (await q<{ app: string }>(
  `SELECT app FROM app_grants WHERE user_id=$1 UNION SELECT product FROM product_links WHERE user_id=$1`, [userId])).map((r) => r.app);
export async function grantApp(userId: string, app: string) {
  if (!product(app)?.url) throw new Refus('Cette application n’est pas encore ouverte.');
  await pool.query('INSERT INTO app_grants (user_id,app) VALUES ($1,$2) ON CONFLICT DO NOTHING', [userId, app]);
  await audit(userId, 'app.grant', app);
}
export async function revokeApp(userId: string, app: string) {
  await pool.query('DELETE FROM app_grants WHERE user_id=$1 AND app=$2', [userId, app]);
  await pool.query('DELETE FROM product_links WHERE user_id=$1 AND product=$2', [userId, app]);
  await audit(userId, 'app.revoke', app);
}
