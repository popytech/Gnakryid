import { readFileSync } from 'node:fs';
/** Configure Logto (idempotent) : npx tsx --env-file=.env scripts/bootstrap.ts */
import { readFile, writeFile } from 'node:fs/promises';
import { manage } from '../lib/logto';

const app = process.env.APP_URL ?? 'http://localhost:3400';
const sms = process.env.GNAKRYSMS_URL ?? 'http://localhost:3000';
const pay = process.env.GNAKRYPAY_URL || 'http://localhost:3001';
// Adresse du service vue depuis le conteneur Logto.
const relay = process.env.RELAY_URL ?? 'http://host.docker.internal:3400';

const existing = await manage<any[]>('GET', '/applications?page=1&page_size=100');
async function application(name: string, type: 'Traditional' | 'SPA', url: string, callback: string) {
  const data = { name, oidcClientMetadata: { redirectUris: [callback], postLogoutRedirectUris: [`${url}/`] } };
  const found = existing.find((a) => a.name === name);
  const a = found ? await manage('PATCH', `/applications/${found.id}`, data) : await manage('POST', '/applications', { ...data, type });
  if (type === 'SPA') return { id: a.id as string, secret: '' };
  const secrets = await manage<any[]>('GET', `/applications/${a.id}/secrets`);
  return { id: a.id as string, secret: secrets[0].value as string };
}
const clients = {
  id: await application('GNAKRY ID', 'Traditional', app, `${app}/auth/callback`),
  sms: await application('GNAKRYSMS', 'Traditional', sms, `${sms}/api/auth/gnakryid/callback`),
  pay: await application('GnakryPay', 'SPA', pay, `${pay}/api/auth/gnakryid/callback`),
};
// Produits facultatifs : déclarés quand leur adresse est posée.
// WATSHOP_CALLBACK = https://<projet>.supabase.co/auth/v1/callback (le retour passe par Supabase).
const extras: string[] = [];
if (process.env.WATSHOP_URL && process.env.WATSHOP_CALLBACK) {
  const a = await application('WatShop', 'Traditional', process.env.WATSHOP_URL, process.env.WATSHOP_CALLBACK);
  extras.push(`# WatShop (Supabase > Authentication > fournisseur OIDC « custom:gnakryid »)
GNAKRY_ID_ISSUER=${process.env.OIDC_ISSUER}
GNAKRY_ID_CLIENT_ID=${a.id}
GNAKRY_ID_CLIENT_SECRET=${a.secret}
`);
}
if (process.env.GNAKRYCARD_URL) {
  const callback = `${process.env.GNAKRYCARD_URL}/api/auth/gnakryid/callback`;
  const a = await application('GNAKRYCARD', 'Traditional', process.env.GNAKRYCARD_URL, callback);
  extras.push(`# GNAKRYCARD (backend/.env)
GNAKRY_ID_ENABLED=1
GNAKRY_ID_ISSUER=${process.env.OIDC_ISSUER}
GNAKRY_ID_CLIENT_ID=${a.id}
GNAKRY_ID_CLIENT_SECRET=${a.secret}
GNAKRY_ID_REDIRECT_URI=${callback}
`);
}

const connectors = await manage<any[]>('GET', '/connectors');
for (const [connectorId, path] of [['http-sms', 'sms'], ['http-email', 'email']] as const) {
  const config = { endpoint: `${relay}/api/connectors/${path}`, authorization: `Bearer ${process.env.RELAY_TOKEN}` };
  const found = connectors.find((c) => c.connectorId === connectorId);
  if (found) await manage('PATCH', `/connectors/${found.id}`, { config });
  else await manage('POST', '/connectors', { connectorId, config });
}

const code = (identifier: 'email' | 'phone') => ({ identifier, password: false, verificationCode: true, isPasswordPrimary: false });
// La CSP de Logto n'accepte que https: ou data: pour les images.
const logo = app.startsWith('https:') ? `${app}/logo.png` : `data:image/png;base64,${readFileSync(new URL('../public/logo.png', import.meta.url)).toString('base64')}`;
await manage('PATCH', '/sign-in-exp', {
  color: { primaryColor: '#165DFF', isDarkModeEnabled: false, darkPrimaryColor: '#165DFF' },
  branding: { logoUrl: logo, favicon: logo },
  customCss: 'body{background:radial-gradient(90% 60% at 80% 0%,#165dff26,transparent),#f4f6fb!important}',
  languageInfo: { autoDetect: false, fallbackLanguage: 'fr' },
  termsOfUseUrl: 'https://www.gnakry.africa/terms',
  privacyPolicyUrl: 'https://www.gnakry.africa/privacy',
  agreeToTermsPolicy: 'ManualRegistrationOnly',
  signUp: { identifiers: ['email', 'phone'], password: false, verify: true, secondaryIdentifiers: [] },
  signIn: { methods: [code('phone'), code('email')] },
  signInMode: 'SignInAndRegister',
  passkeySignIn: { enabled: true, showPasskeyButton: true, allowAutofill: false },
  mfa: { factors: ['Totp', 'WebAuthn', 'BackupCode'], policy: 'NoPrompt' },
});
await manage('PATCH', '/account-center', {
  enabled: true,
  fields: { name: 'Edit', email: 'Edit', phone: 'Edit', mfa: 'Edit', session: 'Edit' },
});

// Écrit l'identifiant de l'application dans .env ; les autres produits les reçoivent dans un fichier ignoré par git.
let env = await readFile('.env', 'utf8');
env = env.replace(/^OIDC_CLIENT_ID=.*$/m, `OIDC_CLIENT_ID=${clients.id.id}`).replace(/^OIDC_CLIENT_SECRET=.*$/m, () => `OIDC_CLIENT_SECRET=${clients.id.secret}`);
await writeFile('.env', env);
const issuer = process.env.OIDC_ISSUER;
await writeFile('.env.produits', `# GNAKRYSMS (.env)
GNAKRY_ID_ISSUER=${issuer}
GNAKRY_ID_CLIENT_ID=${clients.sms.id}
GNAKRY_ID_CLIENT_SECRET=${clients.sms.secret}
GNAKRY_ID_REDIRECT_URI=${sms}/api/auth/gnakryid/callback
# GnakryPay (site et API)
GNAKRY_ID_ISSUER=${issuer}
GNAKRY_ID_CLIENT_ID=${clients.pay.id}
GNAKRY_ID_REDIRECT_URI=${pay}/api/auth/gnakryid/callback
${extras.join('')}`);
console.log('Logto configuré. Identifiants des produits : .env.produits');
