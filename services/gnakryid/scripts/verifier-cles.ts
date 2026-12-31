/** Après avoir posé les clés : npm run cles (aucun SMS envoyé, aucun document transmis). Ajoutez un numéro pour un vrai SMS. */
import Anthropic from '@anthropic-ai/sdk';
import { mailer } from '../lib/notify';
import { secondModel } from '../lib/ai';
import OpenAI from 'openai';
import { sendSms, smsBase } from '../lib/notify';

let failed = false;
async function check(name: string, run: () => Promise<string>) {
  try {
    console.log(`OK     ${name} : ${await run()}`);
  } catch (e) {
    failed = true;
    console.log(`ÉCHEC  ${name} : ${(e as Error).message.slice(0, 160)}`);
  }
}
const need = (k: string) => { if (!process.env[k]) throw new Error(`${k} est vide dans .env`); return process.env[k]!; };

await check('Claude', async () => {
  need('ANTHROPIC_API_KEY');
  return (await new Anthropic().models.retrieve(process.env.ANTHROPIC_MODEL || 'claude-opus-5-6')).id;
});
if (process.env.OPENAI_API_KEY) await check('OpenAI (seconde lecture)', async () =>
  (await new OpenAI().models.retrieve(process.env.OPENAI_MODEL || 'gpt-6.3-astra')).id);
else await check('Claude (seconde lecture)', async () => {
  need('ANTHROPIC_API_KEY');
  return (await new Anthropic().models.retrieve(secondModel())).id;
});
await check('GNAKRYSMS', async () => {
  const key = need('GNAKRYSMS_API_KEY'), from = need('GNAKRYSMS_SENDER');
  const res = await fetch(`${smsBase()}/sms/send`, {
    method: 'POST', headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: JSON.stringify({ to: '+224620000000', from, message: 'Essai GNAKRY ID', dry_run: true }),
  });
  const body = await res.json().catch(() => null) as any;
  if (!res.ok) throw new Error(`${res.status} ${body?.error?.code ?? ''} ${body?.error?.message ?? ''}`);
  const to = process.argv[2];
  if (!to) return `clé et expéditeur valides, solde ${body?.balance ?? '?'} (essai à blanc)`;
  await sendSms(to, 'GNAKRY ID : ceci est un SMS de test.');
  return `SMS envoyé à ${to}`;
});
await check('E-mail (Resend ou SMTP)', async () => {
  await mailer().verify();
  return process.env.RESEND_API_KEY ? 'Resend' : `SMTP ${process.env.SMTP_HOST}`;
});
if (!process.env.AI_PROVIDER) console.log('Lecture des documents : vraies IA.');
else console.log(`ATTENTION : AI_PROVIDER=${process.env.AI_PROVIDER}, videz-le pour utiliser les vraies IA.`);
process.exit(failed ? 1 : 0);
