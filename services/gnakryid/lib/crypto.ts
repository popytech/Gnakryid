import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

/** La clé vit dans l'environnement (gestionnaire de secrets), jamais dans la base. */
function masterKey(): Buffer {
  const hex = process.env.GNAKRYID_ENCRYPTION_KEY ?? '';
  if (!/^[0-9a-f]{64}$/i.test(hex)) throw new Error('GNAKRYID_ENCRYPTION_KEY : 64 caractères hexadécimaux requis');
  return Buffer.from(hex, 'hex');
}
export function encrypt(data: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', masterKey(), iv);
  return Buffer.concat([iv, c.update(data), c.final(), c.getAuthTag()]);
}
export function decrypt(data: Buffer): Buffer {
  const d = createDecipheriv('aes-256-gcm', masterKey(), data.subarray(0, 12));
  d.setAuthTag(data.subarray(-16));
  return Buffer.concat([d.update(data.subarray(12, -16)), d.final()]);
}
export const sha256 = (v: string | Buffer) => createHash('sha256').update(v).digest('hex');
export const hmac = (secret: string, v: string) => createHmac('sha256', secret).update(v).digest('hex');
export const token = (bytes = 24) => randomBytes(bytes).toString('base64url');
export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Signature des webhooks : `t=<secondes>,v1=<hmac>` sur `t.corps`. */
export function signPayload(secret: string, body: string, now = Date.now()) {
  const t = Math.floor(now / 1000);
  return `t=${t},v1=${hmac(secret, `${t}.${body}`)}`;
}
export function verifyPayload(secret: string, body: string, header: string, now = Date.now()) {
  const m = /^t=(\d+),v1=([0-9a-f]{64})$/.exec(header);
  if (!m || Math.abs(now / 1000 - Number(m[1])) > 300) return false;
  return safeEqual(m[2], hmac(secret, `${m[1]}.${body}`));
}
