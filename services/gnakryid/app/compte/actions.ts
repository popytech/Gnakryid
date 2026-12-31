'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import * as account from '@/lib/account';
import { requireUser, type User } from '@/lib/auth';
import { decrypt, encrypt } from '@/lib/crypto';
import { newSecret } from '@/lib/totp';

/** Exécute une action puis revient sur la page, avec le message à afficher. */
async function run(page: string, fn: (u: User) => Promise<unknown>, ok = '') {
  const user = await requireUser(page);
  let query = ok ? `?info=${encodeURIComponent(ok)}` : '';
  try {
    await fn(user);
  } catch (e) {
    const message = e instanceof account.Refus ? e.message : (e as Error).name === 'ZodError' ? 'Vérifiez les champs.' : 'Action impossible pour le moment.';
    if (!(e instanceof account.Refus)) console.error(e);
    query = `?erreur=${encodeURIComponent(message)}`;
  }
  revalidatePath('/compte', 'layout');
  redirect(`${page}${query}`);
}
const s = (f: FormData, k: string) => String(f.get(k) ?? '');
const cookie = { httpOnly: true, sameSite: 'strict', path: '/', secure: process.env.APP_URL?.startsWith('https:') } as const;

export const nameAction = async (f: FormData) => run('/compte/profil', (u) => account.updateProfile(u, s(f, 'name'), 'fr'), 'Nom enregistré.');
export const pseudoAction = async (f: FormData) => run('/compte/profil', (u) => account.setPseudo(u.id, s(f, 'pseudo')), 'Pseudo enregistré.');
export const photoAction = async (f: FormData) => run('/compte/profil', async (u) => {
  const file = f.get('photo');
  if (!(file instanceof File)) throw new account.Refus('Choisissez une image.');
  await account.setPhoto(u.id, Buffer.from(await file.arrayBuffer()));
}, 'Photo mise à jour.');
export const themeAction = async (theme: string) => run('/compte/profil', async (u) => {
  (await cookies()).set('gid_theme', await account.setTheme(u.id, theme), { ...cookie, sameSite: 'lax', maxAge: 365 * 86400 });
});
export async function codesAction(kind: 'email' | 'phone', f: FormData) {
  const value = s(f, 'value');
  return run('/compte/profil', async (u) => {
    await account.requestContactCodes(u, kind, value);
    (await cookies()).set('gid_contact', JSON.stringify({ kind, value }), { ...cookie, maxAge: 600 });
  }, 'Deux codes envoyés : sur votre contact actuel et sur le nouveau.');
}
export async function confirmAction(kind: 'email' | 'phone', value: string, f: FormData) {
  return run('/compte/profil', async (u) => {
    await account.confirmContact(u, kind, value, s(f, 'current'), s(f, 'new'));
    (await cookies()).set('gid_contact', '', { path: '/', maxAge: 0 });
  }, 'Contact modifié.');
}

export const businessAction = async (f: FormData) => run('/compte/identite', (u) => account.addBusiness(u.id, s(f, 'name')), 'Entreprise ajoutée.');
export const inviteAction = async (id: string, f: FormData) => run('/compte/identite', (u) => account.invite(u, id, s(f, 'email'), s(f, 'role')), 'Invitation envoyée.');
export const roleAction = async (id: string, member: string, f: FormData) => run('/compte/identite', (u) => account.setMemberRole(u.id, id, member, s(f, 'role')), 'Rôle modifié.');

export const revokeAction = async (app: string) => run('/compte/applications', (u) => account.revokeApp(u.id, app), 'Accès retiré.');
export const notificationAction = async (id: string, on: boolean) => run('/compte/notifications', (u) => account.setNotification(u.id, id, on));
export const channelAction = async (channel: string, on: boolean) => run('/compte/securite', (u) => account.setChannel(u, channel, on));

export const totpStartAction = async () => run('/compte/securite', async () => {
  (await cookies()).set('gid_totp', encrypt(Buffer.from(newSecret())).toString('base64url'), { ...cookie, maxAge: 600 });
});
export async function totpSecret() {
  const raw = (await cookies()).get('gid_totp')?.value;
  try { return raw ? decrypt(Buffer.from(raw, 'base64url')).toString() : null; } catch { return null; }
}
export const totpConfirmAction = async (f: FormData) => run('/compte/securite', async (u) => {
  const secret = await totpSecret();
  if (!secret) throw new account.Refus('La configuration a expiré : recommencez.');
  await account.enableTotp(u, secret, s(f, 'code'));
  (await cookies()).set('gid_totp', '', { path: '/', maxAge: 0 });
}, 'Double authentification activée.');
export const totpCancelAction = async () => run('/compte/securite', async () => { (await cookies()).set('gid_totp', '', { path: '/', maxAge: 0 }); });
export const totpDisableAction = async () => run('/compte/securite', (u) => account.disableTotp(u), 'Double authentification désactivée.');

export const closeAction = async () => run('/compte/securite', (u) => account.closeAllSessions(u.id));
export const deactivateAction = async () => run('/compte/securite', (u) => account.deactivate(u.id));
export const deleteAction = async (f: FormData) => run('/compte/securite', async (u) => {
  if (s(f, 'confirm') !== 'SUPPRIMER') throw new account.Refus('Écrivez SUPPRIMER pour confirmer.');
  await account.deleteAccount(u);
});
