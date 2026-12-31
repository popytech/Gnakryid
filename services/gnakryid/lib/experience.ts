/** Appels du navigateur au serveur d'identité (même origine) : envoi et vérification des codes. */
export type Identifier = { type: 'phone' | 'email'; value: string };
export interface Pending { identifier: Identifier; verificationId: string; sentAt: number }

export class ApiProblem extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

export async function api<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/experience${path}`, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { /* réponse vide ou non JSON */ }
  if (!res.ok) {
    // Les refus d'envoi (limites, canal) arrivent enveloppés par le connecteur.
    let message: string = json?.message ?? 'Action impossible pour le moment.';
    const inner = /\\?"message\\?":\s*\\?"([^"\\]+)/.exec(String(json?.data?.message ?? ''));
    if (inner) message = inner[1];
    throw new ApiProblem(res.status, json?.code ?? '', message);
  }
  return json as T;
}

const KEY = 'gid_pending';
export const readPending = (): Pending | null => JSON.parse(sessionStorage.getItem(KEY) ?? 'null');
export const forgetPending = () => sessionStorage.removeItem(KEY);

export async function sendCode(identifier: Identifier) {
  await api('PUT', '', { interactionEvent: 'SignIn' });
  const { verificationId } = await api('POST', '/verification/verification-code', { identifier, interactionEvent: 'SignIn' });
  const pending: Pending = { identifier, verificationId, sentAt: Date.now() };
  sessionStorage.setItem(KEY, JSON.stringify(pending));
  return pending;
}

/** Termine la connexion ; renvoie l'adresse à ouvrir, ou `totp` si la double authentification est demandée. */
export async function finish(): Promise<string | 'totp'> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return (await api<{ redirectTo: string }>('POST', '/submit')).redirectTo;
    } catch (e) {
      const code = (e as ApiProblem).code;
      if (code === 'session.mfa.require_mfa_verification') return 'totp';
      if (/passkey|mfa/.test(code)) await api('POST', /passkey/.test(code) ? '/profile/mfa/passkey-skipped' : '/profile/mfa/mfa-skipped');
      else throw e;
    }
  }
  return (await api<{ redirectTo: string }>('POST', '/submit')).redirectTo;
}

/** Un seul compte par personne : connexion si le contact est connu, inscription sinon. */
export async function verifyCode(p: Pending, code: string) {
  await api('POST', '/verification/verification-code/verify', { identifier: p.identifier, verificationId: p.verificationId, code });
  try {
    await api('POST', '/identification', { verificationId: p.verificationId });
  } catch (e) {
    const problem = e as ApiProblem;
    if (problem.code === 'session.mfa.require_mfa_verification') return 'totp' as const;
    if (problem.code !== 'user.user_not_exist') throw e;
    await api('PUT', '/interaction-event', { interactionEvent: 'Register' });
    await api('POST', '/identification', { verificationId: p.verificationId });
  }
  return finish();
}

export async function verifyTotp(code: string) {
  await api('POST', '/verification/totp/verify', { code });
  return finish();
}
