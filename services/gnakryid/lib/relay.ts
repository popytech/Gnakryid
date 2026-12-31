/** Relais entre le serveur d'identité et GNAKRYSMS : choix du canal et limites d'envoi. */
import { randomUUID } from 'node:crypto';
import { setting } from './db';
import { sendCode } from './notify';

export const DEFAULT_CHANNELS = {
  smsCountries: ['+224'], whatsappCountries: [] as string[], email: true, sms: true, whatsapp: false,
  perTargetPerHour: 5, perIpPerHour: 20,
};
export type Channels = typeof DEFAULT_CHANNELS;

export function channelFor(type: 'sms' | 'email', to: string, c: Channels): 'sms' | 'whatsapp' | 'email' | null {
  if (type === 'email') return c.email ? 'email' : null;
  if (c.sms && c.smsCountries.some((p) => to.startsWith(p))) return 'sms';
  if (c.whatsapp && c.whatsappCountries.some((p) => to.startsWith(p))) return 'whatsapp';
  return null;
}

export const e164 = (phone: string) => {
  const p = `+${phone.replace(/\D/g, '')}`;
  return /^\+\d{8,15}$/.test(p) ? p : null;
};

export interface Counter { hit(key: string, ttl: number): Promise<number> }

export class RelayError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export async function relay(
  body: { to: string; type: 'sms' | 'email'; code: string; ip?: string },
  counter: Counter,
  channels?: Channels,
  send = sendCode,
  refused?: (type: 'sms' | 'email', to: string) => Promise<boolean>,
) {
  const c = channels ?? { ...DEFAULT_CHANNELS, ...(await setting<Partial<Channels>>('channels', {})) };
  const to = body.type === 'sms' ? e164(body.to) : body.to.trim().toLowerCase();
  if (!to) throw new RelayError(400, 'Destinataire invalide');
  // Canal coupé par la personne dans « Sécurité ».
  if (refused && await refused(body.type, to)) throw new RelayError(422, 'Ce canal est désactivé sur ce compte : utilisez un autre moyen.');
  const channel = channelFor(body.type, to, c);
  if (!channel) throw new RelayError(422, 'Ce canal n’est pas ouvert pour ce pays : utilisez l’e-mail.');
  if ((await counter.hit(`code:to:${to}`, 3600)) > c.perTargetPerHour) throw new RelayError(429, 'Trop de codes demandés pour ce contact.');
  if (body.ip && (await counter.hit(`code:ip:${body.ip}`, 3600)) > c.perIpPerHour) throw new RelayError(429, 'Trop de demandes depuis cette adresse.');
  try {
    await send({ channel, to, code: body.code, idempotencyKey: randomUUID() });
  } catch (error) {
    console.error('envoi du code', channel, (error as Error).message);
    throw new RelayError(502, channel === 'sms' ? 'Envoi impossible : essayez l’e-mail.' : 'Envoi impossible pour le moment.');
  }
  return { channel };
}
