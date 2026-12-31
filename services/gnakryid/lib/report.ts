import PDFDocument from 'pdfkit';
import { q } from './db';

const STATUS: Record<string, string> = {
  draft: 'Brouillon', submitted: 'Reçu', processing: 'En analyse', reanalysis: 'Nouvelle analyse', needs_correction: 'À corriger',
  verified: 'Vérifié (pièces cohérentes)', rejected: 'Refusé', expired: 'Expiré', revoked: 'Révoqué',
};

export async function report(v: any): Promise<Buffer> {
  const decisions = await q('SELECT decision, reason, models, created_at FROM decisions WHERE verification_id=$1 ORDER BY created_at', [v.id]);
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c)).on('end', () => resolve(Buffer.concat(chunks))).on('error', reject);
    const date = (d: Date | null) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
    doc.rect(0, 0, doc.page.width, 90).fill('#0E1A2B');
    doc.fill('#FFFFFF').fontSize(22).text('GNAKRY ID', 50, 30).fontSize(11).text('Rapport de vérification d’entreprise');
    doc.fill('#111111').moveDown(3).fontSize(12);
    for (const [label, value] of [['Dossier', v.id], ['Entreprise', v.business_name ?? '—'], ['Statut', STATUS[v.status]],
      ['Vérifié le', date(v.verified_at)], ['Expire le', date(v.expires_at)]]) doc.text(`${label} : ${value}`);
    doc.moveDown().fontSize(14).text('Historique des décisions').fontSize(10);
    for (const d of decisions)
      doc.moveDown(0.5).text(`${date(d.created_at)} — ${STATUS[d.decision]}`).fill('#444444').text(d.reason).text(`Modèles : ${d.models.join(', ')}`).fill('#111111');
    doc.moveDown(2).fontSize(9).fill('#555555').text(
      '« Vérifié » signifie que les pièces fournies sont cohérentes entre elles. Leur authenticité n’est pas confirmée par une source officielle (RCCM, NIF).');
    doc.end();
  });
}
