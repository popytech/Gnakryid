/** Inscription par code puis connexion réelle (serveur sur :3400 et Logto démarrés) : npx tsx --env-file=.env scripts/e2e-login.ts */
import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const app = process.env.APP_URL!;
const idp = new URL(process.env.OIDC_ISSUER!).origin;
const mail = 'http://localhost:8025/api/v1';
const jar = new Map<string, Map<string, string>>();

async function http(url: string, init: RequestInit = {}) {
  const u = new URL(url);
  const cookies = jar.get(u.port) ?? new Map();
  jar.set(u.port, cookies);
  const res = await fetch(u, { ...init, redirect: 'manual', headers: { ...init.headers, cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') } });
  for (const c of res.headers.getSetCookie()) {
    const [pair] = c.split(';');
    const i = pair.indexOf('=');
    cookies.set(pair.slice(0, i), pair.slice(i + 1));
  }
  return res;
}
async function api(method: string, path: string, body?: unknown) {
  const res = await http(`${idp}/api/experience${path}`, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const text = await res.text();
  assert.ok(res.ok, `${method} ${path} : ${res.status} ${text}`);
  return text.startsWith('{') ? JSON.parse(text) : null;
}
/** Suit les redirections jusqu'à l'adresse de retour du client. */
async function follow(url: string, callback: string) {
  for (let i = 0; i < 12; i++) {
    if (url.startsWith(callback)) return url;
    const res = await http(url);
    const next = res.headers.get('location');
    assert.ok(next, `redirection attendue depuis ${url} (${res.status})`);
    url = new URL(next, url).href;
  }
  throw new Error('trop de redirections');
}

const email = `essai-${Date.now()}@gnakry.local`;
await fetch(`${mail}/messages`, { method: 'DELETE' });

// 1. Départ depuis GNAKRY ID, inscription par code.
const start = await http(`${app}/auth/login?next=/compte`);
const authorize = start.headers.get('location')!;
await http(authorize);
await api('PUT', '', { interactionEvent: 'Register' });
const identifier = { type: 'email', value: email };
const { verificationId } = await api('POST', '/verification/verification-code', { identifier, interactionEvent: 'Register' });
let code = '';
for (let i = 0; i < 20 && !code; i++) {
  await new Promise((r) => setTimeout(r, 500));
  const { messages } = await (await fetch(`${mail}/messages`)).json();
  if (messages.length) code = (await (await fetch(`${mail}/message/${messages[0].ID}`)).json()).Text.match(/\b\d{6}\b/)?.[0] ?? '';
}
assert.ok(code, 'code reçu par e-mail');
await api('POST', '/verification/verification-code/verify', { identifier, verificationId, code });
await api('POST', '/identification', { verificationId });
// Logto propose une clé d'accès : la personne peut remettre à plus tard.
await api('POST', '/profile/mfa/passkey-skipped');
const { redirectTo } = await api('POST', '/submit');

// 2. Retour sur GNAKRY ID : session et « Mon compte ».
const callback = await follow(redirectTo, `${app}/auth/callback`);
const back = await http(callback);
assert.equal(new URL(back.headers.get('location')!, app).pathname, '/compte');
const page = await (await http(`${app}/compte`)).text();
assert.ok(page.includes('Votre compte') && page.includes(email), 'page Mon compte');
console.log('GNAKRY ID : inscription par code et Mon compte OK');

// 3. Même session : GnakryPay et GNAKRYSMS obtiennent un jeton sans nouvelle saisie.
const produits = await readFile('.env.produits', 'utf8');
const [smsBlock, payBlock] = produits.split('# GnakryPay');
const read = (block: string, key: string) => block.match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1] ?? '';

for (const [name, block] of [['GNAKRYSMS', smsBlock], ['GnakryPay', payBlock]]) {
  const config = { issuer: read(block, 'GNAKRY_ID_ISSUER'), clientId: read(block, 'GNAKRY_ID_CLIENT_ID'),
    clientSecret: read(block, 'GNAKRY_ID_CLIENT_SECRET'), redirectUri: read(block, 'GNAKRY_ID_REDIRECT_URI'), enabled: true };
  const verifier = randomBytes(48).toString('base64url'), nonce = randomBytes(32).toString('base64url');
  const url = new URL(`${idp}/oidc/auth`);
  url.search = new URLSearchParams({ response_type: 'code', client_id: config.clientId, redirect_uri: config.redirectUri, state: nonce, nonce,
    scope: 'openid profile email phone', code_challenge_method: 'S256', code_challenge: createHash('sha256').update(verifier).digest('base64url') }).toString();
  const result = new URL(await follow(url.href, config.redirectUri));
  const authCode = result.searchParams.get('code');
  assert.ok(authCode, `${name} : ${result.search}`);
  if (name === 'GNAKRYSMS') {
    const sms = await import(new URL('file:///C:/Users/I%20AM/Desktop/GNAKRYSMS/GnakrySMS/Site-Web/lib/auth/gnakryid.ts').href);
    const tokens = await sms.exchangeOidcCode({ config, code: authCode, codeVerifier: verifier });
    const claims = await sms.verifyGnakryIdToken({ config, idToken: tokens.id_token, nonce });
    assert.equal(claims.email, email);
    assert.ok(claims.emailVerified);
  } else {
    const pay = await import(new URL('file:///C:/Users/I%20AM/Desktop/DEVINGBOY/GNAKRYPAY/gnakrypay-api/src/modules/auth/gnakryid-oidc.ts').href);
    const claims = await pay.authenticateGnakryIdCode({ config, code: authCode, codeVerifier: verifier, nonce });
    assert.equal(claims.email, email);
  }
  console.log(`${name} : connexion avec la même session OK`);
}

// 4. API des produits, parcours de vérification et espaces internes.
const { issueClient } = await import('../lib/clients');
const { pool } = await import('../lib/db');
const { apiKey } = await issueClient('e2e', 'e2e', null);
const headers = { authorization: `Bearer ${apiKey}`, 'content-type': 'application/json' };
const refused = await fetch(`${app}/api/v1/verifications`, { method: 'POST', headers, body: JSON.stringify({ external_id: 'x' }) });
assert.equal(refused.status, 400, 'Idempotency-Key obligatoire');
const created = await (await fetch(`${app}/api/v1/verifications`, { method: 'POST', headers: { ...headers, 'idempotency-key': email }, body: JSON.stringify({ external_id: email }) })).json();
assert.ok(created.url, 'adresse du parcours');
assert.equal((await fetch(`${app}/api/v1/verifications/${created.id}`, { headers })).status, 200);
const ouvre = async (path: string) => {
  const res = await http(`${app}${path}`);
  const html = await res.text();
  assert.ok(res.status === 200 && !html.includes('Application error'), `${path} : ${res.status}`);
  return html;
};
await ouvre(`/verification/${created.id}`);
await ouvre('/compte/donnees');
for (const [role, path] of [['supervisor', '/supervision'], ['tech_admin', '/admin']]) {
  await pool.query('UPDATE users SET internal_role=$2 WHERE email=$1', [email, role]);
  await ouvre(path);
}
await pool.query('UPDATE users SET internal_role=NULL WHERE email=$1', [email]);

// 5. Mon compte : profil, changement d'e-mail par deux codes, sessions, suppression.
const account = await import('../lib/account');
const { redis } = await import('../lib/queue');
const user = (await pool.query('SELECT * FROM users WHERE email=$1', [email])).rows[0];
const codeFor = async (to: string) => {
  for (let i = 0; i < 20; i++) {
    const { messages } = await (await fetch(`${mail}/search?query=${encodeURIComponent(`to:${to}`)}`)).json();
    if (messages.length) {
      const found = (await (await fetch(`${mail}/message/${messages[0].ID}`)).json()).Text.match(/\b\d{6}\b/)?.[0];
      if (found) return found as string;
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`aucun code pour ${to}`);
};
await account.updateProfile(user, 'Personne Essai', 'fr');
const nouveau = `nouveau-${Date.now()}@gnakry.local`;
await fetch(`${mail}/messages`, { method: 'DELETE' });
await account.requestContactCodes(user, 'email', nouveau);
await account.confirmContact(user, 'email', nouveau, await codeFor(email), await codeFor(nouveau));
await account.closeAllSessions(user.id);
assert.equal((await http(`${app}/compte`)).status, 307, 'session fermée');
await account.deleteAccount({ ...user, email: nouveau });
assert.equal((await pool.query('SELECT 1 FROM users WHERE id=$1', [user.id])).rowCount, 0);
console.log('Mon compte : profil, contact, sessions, suppression OK');
redis().disconnect();
await pool.end();
console.log('API, parcours de vérification, supervision et administration : OK');
