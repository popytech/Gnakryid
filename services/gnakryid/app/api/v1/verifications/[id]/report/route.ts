import { apiClient, fail } from '@/lib/api';
import { currentUser } from '@/lib/auth';
import { audit, one } from '@/lib/db';
import { report } from '@/lib/report';

/** Rapport PDF : pour le marchand propriétaire ou le produit demandeur. Aucun document ni numéro de pièce. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const client = await apiClient(request);
  const user = client ? null : await currentUser();
  const v = await one(
    `SELECT v.*, b.name AS business_name FROM verifications v LEFT JOIN businesses b ON b.id=v.business_id
     WHERE v.id=$1 AND (v.api_client_id=$2 OR v.owner_user_id=$3)`, [id, client?.id ?? null, user?.id ?? null]);
  if (!v) return fail(404, 'not_found', 'Vérification introuvable.');
  await audit(client ? `api:${client.product}` : user!.id, 'report.download', id);
  return new Response(new Uint8Array(await report(v)), {
    headers: { 'content-type': 'application/pdf', 'content-disposition': `attachment; filename="${id}.pdf"`, 'cache-control': 'no-store' },
  });
}
