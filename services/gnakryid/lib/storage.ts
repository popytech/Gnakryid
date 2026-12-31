import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { decrypt, encrypt, hmac, safeEqual, token } from './crypto';

const root = () => path.resolve(process.env.STORAGE_DIR ?? './storage');

export async function store(data: Buffer): Promise<string> {
  const name = `${token(18)}.enc`;
  await mkdir(root(), { recursive: true });
  await writeFile(path.join(root(), name), encrypt(data), { mode: 0o600 });
  return name;
}
export const load = async (name: string) => decrypt(await readFile(path.join(root(), path.basename(name))));
export const remove = (name: string) => rm(path.join(root(), path.basename(name)), { force: true });

/** Lien privé valable 5 minutes. */
export function signedLink(documentId: string, actor: string, now = Date.now()) {
  const exp = Math.floor(now / 1000) + 300;
  const sig = hmac(process.env.GNAKRYID_LINK_SECRET!, `${documentId}.${actor}.${exp}`);
  return `/api/files/${documentId}?exp=${exp}&actor=${encodeURIComponent(actor)}&sig=${sig}`;
}
export function checkLink(documentId: string, actor: string, exp: number, sig: string, now = Date.now()) {
  if (!(exp > now / 1000)) return false;
  return safeEqual(sig, hmac(process.env.GNAKRYID_LINK_SECRET!, `${documentId}.${actor}.${exp}`));
}
