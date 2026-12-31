import net from 'node:net';

/** ClamAV (protocole INSTREAM). En cas de doute ou de panne : on refuse. */
export function scan(data: Buffer): Promise<'clean' | 'infected'> {
  return new Promise((resolve, reject) => {
    const s = net.connect(Number(process.env.CLAMAV_PORT ?? 3310), process.env.CLAMAV_HOST ?? '127.0.0.1');
    let out = '';
    s.setTimeout(30_000, () => s.destroy(new Error('antivirus : délai dépassé')));
    s.on('error', reject);
    s.on('data', (d) => (out += d));
    s.on('end', () => (/\bOK\b/.test(out) ? resolve('clean') : /FOUND/.test(out) ? resolve('infected') : reject(new Error('antivirus indisponible'))));
    s.on('connect', () => {
      s.write('zINSTREAM\0');
      for (let i = 0; i < data.length; i += 65536) {
        const chunk = data.subarray(i, i + 65536);
        const len = Buffer.alloc(4);
        len.writeUInt32BE(chunk.length);
        s.write(len);
        s.write(chunk);
      }
      s.write(Buffer.alloc(4));
    });
  });
}
