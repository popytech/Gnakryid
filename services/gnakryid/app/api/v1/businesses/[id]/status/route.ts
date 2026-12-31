import { apiClient, fail } from '@/lib/api';
import { one } from '@/lib/db';
import { publicVerification } from '@/lib/webhooks';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const client = await apiClient(request);
  if (!client) return fail(401, 'unauthorized', 'Clé API invalide.');
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(404, 'not_found', 'Entreprise introuvable.');
  const v = await one('SELECT * FROM verifications WHERE business_id=$1 AND api_client_id=$2 ORDER BY created_at DESC LIMIT 1', [id, client.id]);
  return v ? Response.json(publicVerification(v)) : fail(404, 'not_found', 'Entreprise introuvable.');
}
