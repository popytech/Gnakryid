/** Image fournie à l'API : contenu en base64 ou adresse HTTPS publique (jamais le réseau interne). */
import { lookup } from 'node:dns';
import { get } from 'node:https';
import { BlockList, isIP } from 'node:net';
import { MAX_BYTES } from './quality';
import { Refus } from './identity';

const inner = new BlockList();
for (const [net, bits] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const)
  inner.addSubnet(net, bits, 'ipv4');
inner.addAddress('::', 'ipv6');
inner.addAddress('::1', 'ipv6');
for (const [net, bits] of [['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96]] as const) inner.addSubnet(net, bits, 'ipv6');
export const isInternal = (ip: string) => inner.check(ip, isIP(ip) === 6 ? 'ipv6' : 'ipv4');

function download(url: URL): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const fail = () => reject(new Refus('Image inaccessible : fournissez une adresse HTTPS publique ou le contenu en base64.'));
    if (url.protocol !== 'https:' || url.username || isIP(url.hostname.replace(/[[\]]/g, ''))) return fail();
    const req = get(url, {
      signal: AbortSignal.timeout(10_000),
      // L'adresse réellement jointe est contrôlée (pas de redirection, pas de changement de DNS après coup).
      lookup: (host, options, done) => lookup(host, { ...options, all: true }, (error, list) => {
        const found = list as { address: string; family: number }[];
        if (error || !found.length || found.some((a) => isInternal(a.address))) return done(error ?? new Error('adresse refusée'), '', 4);
        return (options as { all?: boolean }).all ? (done as any)(null, found) : done(null, found[0].address, found[0].family);
      }),
    }, (res) => {
      if (res.statusCode !== 200) { res.resume(); return fail(); }
      const parts: Buffer[] = [];
      let size = 0;
      res.on('data', (d) => { size += d.length; if (size > MAX_BYTES) { req.destroy(); fail(); } else parts.push(d); });
      res.on('end', () => resolve(Buffer.concat(parts)));
      res.on('error', fail);
    });
    req.on('error', fail);
  });
}

export async function imageFrom(value: string): Promise<Buffer> {
  if (/^https?:\/\//i.test(value)) return download(new URL(value));
  const raw = value.replace(/^data:[\w/+.-]+;base64,/, '');
  if (!/^[A-Za-z0-9+/\r\n]+=*$/.test(raw)) throw new Refus('Image : base64 ou adresse HTTPS attendue.');
  return Buffer.from(raw, 'base64');
}
