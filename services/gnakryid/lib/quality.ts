import sharp from 'sharp';

export const MAX_BYTES = 10 * 1024 * 1024;

export function sniff(data: Buffer): 'application/pdf' | 'image/jpeg' | 'image/png' | null {
  if (data.subarray(0, 5).toString() === '%PDF-') return 'application/pdf';
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'image/jpeg';
  if (data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  return null;
}

/** Photo envoyée aux IA : redressée et réduite (limites de taille des API). Les PDF passent tels quels. */
export async function forReading(data: Buffer, mime: string): Promise<{ data: Buffer; mime: string }> {
  if (mime === 'application/pdf') return { data, mime };
  return { data: await sharp(data).rotate().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 88 }).toBuffer(), mime: 'image/jpeg' };
}

/** Variance du laplacien : faible = floue. Bords très chargés = pièce coupée. */
export async function imageProblem(data: Buffer): Promise<string | null> {
  const img = sharp(data, { failOn: 'error' });
  const meta = await img.metadata();
  if (!meta.width || !meta.height || Math.min(meta.width, meta.height) < 600)
    return 'Image trop petite : au moins 600 pixels sur le plus petit côté.';
  const { data: px, info } = await img.greyscale().resize(800, 800, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let sum = 0, sq = 0, n = 0, border = 0, borderN = 0;
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const l = px[i - 1] + px[i + 1] + px[i - w] + px[i + w] - 4 * px[i];
      sum += l; sq += l * l; n++;
      if (x < 4 || y < 4 || x > w - 5 || y > h - 5) { borderN++; if (Math.abs(l) > 60) border++; }
    }
  const variance = sq / n - (sum / n) ** 2;
  if (variance < 60) return 'Photo floue : reprenez-la, bien nette et bien éclairée.';
  if (border / borderN > 0.12) return 'Document coupé : cadrez la pièce entière avec une petite marge.';
  return null;
}
