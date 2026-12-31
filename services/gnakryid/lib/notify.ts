/**
 * SMS : API publique GNAKRYSMS (https://www.gnakrysms.com/openapi.json), une clé suffit.
 * E-mail : Resend (RESEND_API_KEY) ou un autre SMTP (l'API publique GNAKRYSMS n'ouvre pas encore l'e-mail).
 */
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import nodemailer from 'nodemailer';
import { codeEmail, noticeEmail, renderEmail, socialLinks, type Email } from './email-template';

export const smsBase = () => (process.env.GNAKRYSMS_API_URL || 'https://www.gnakrysms.com/api/v1').replace(/\/$/, '');

export async function sendSms(to: string, message: string, idempotencyKey: string = randomUUID()) {
  const key = process.env.GNAKRYSMS_API_KEY, from = process.env.GNAKRYSMS_SENDER;
  if (!key || !from) throw new Error('GNAKRYSMS_API_KEY ou GNAKRYSMS_SENDER manquant');
  const request = () => fetch(`${smsBase()}/sms/send`, {
    method: 'POST',
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json', 'idempotency-key': idempotencyKey },
    body: JSON.stringify({ to, from, message }),
    signal: AbortSignal.timeout(8000),
  });
  // Une reprise avec la même clé : jamais deux SMS.
  let res = await request().catch(() => null);
  if (!res || res.status >= 500 || res.status === 429) res = await request();
  if (!res.ok) {
    const code = ((await res.json().catch(() => null)) as { error?: { code?: string } } | null)?.error?.code;
    throw new Error(`GNAKRYSMS a refusé l’envoi (${res.status}${code ? ` ${code}` : ''})`);
  }
}

/** Resend par sa porte SMTP quand sa clé est posée ; sinon le SMTP configuré (Mailpit en test). */
export function mailer() {
  const resend = process.env.RESEND_API_KEY;
  if (!resend && !process.env.SMTP_HOST) throw new Error('RESEND_API_KEY ou SMTP_HOST manquant');
  const port = resend ? 465 : Number(process.env.SMTP_PORT || 587);
  return nodemailer.createTransport({
    host: resend ? 'smtp.resend.com' : process.env.SMTP_HOST, port, secure: port === 465,
    auth: resend ? { user: 'resend', pass: resend } : process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
  });
}

export async function sendEmail(to: string, subject: string, text: string, design: Email = noticeEmail(subject, text)) {
  await mailer().sendMail({
    from: process.env.SMTP_FROM || 'GNAKRY ID <no-reply@gnakry.africa>', to, subject, text, html: renderEmail(design),
    attachments: [
      { filename: 'gnakry-id.png', path: join(process.cwd(), 'public', 'logo-white.png'), cid: 'logo' },
      ...socialLinks().map((n) => ({ filename: `${n.id}.png`, path: join(process.cwd(), 'public', 'social', `${n.id}.png`), cid: `social-${n.id}` })),
    ],
  });
}

export async function sendCode(input: { channel: 'sms' | 'whatsapp' | 'email'; to: string; code: string; idempotencyKey: string }) {
  // Message sans « ê » ni « ç » : un seul segment SMS.
  const text = `Code GNAKRY ID : ${input.code}. Il expire dans 10 minutes. Ne le partagez jamais.`;
  if (input.channel === 'sms') return sendSms(input.to, text, input.idempotencyKey);
  if (input.channel === 'email') return sendEmail(input.to, 'Votre code GNAKRY ID', text, codeEmail(input.code));
  throw new Error('WhatsApp non ouvert');
}

export async function sendNotice(to: { phone?: string | null; email?: string | null }, subject: string, text: string) {
  const jobs: Promise<unknown>[] = [];
  if (to.phone?.startsWith('+224')) jobs.push(sendSms(to.phone, `${subject}. ${text}`.slice(0, 300)));
  if (to.email) jobs.push(sendEmail(to.email, subject, text));
  for (const r of await Promise.allSettled(jobs)) if (r.status === 'rejected') console.error('notification non envoyée', String(r.reason));
}
