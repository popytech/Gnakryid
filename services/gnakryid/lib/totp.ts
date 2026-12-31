/** Code à usage unique (RFC 6238) : sert à confirmer l'application avant d'activer la double authentification. */
import { createHmac, randomBytes } from 'node:crypto';

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export const newSecret = () => [...randomBytes(32)].map((b) => B32[b % 32]).join('');

function key(secret: string) {
  let bits = '';
  for (const c of secret) bits += B32.indexOf(c).toString(2).padStart(5, '0');
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
}
export function totp(secret: string, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const h = createHmac('sha1', key(secret)).update(counter).digest();
  return String((h.readUInt32BE(h[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}
export const checkTotp = (secret: string, code: string, now = Date.now()) =>
  [-1, 0, 1].some((drift) => totp(secret, Math.floor(now / 30_000) + drift) === code);
export const totpUri = (secret: string, account: string) =>
  `otpauth://totp/GNAKRY%20ID:${encodeURIComponent(account)}?secret=${secret}&issuer=GNAKRY%20ID`;
