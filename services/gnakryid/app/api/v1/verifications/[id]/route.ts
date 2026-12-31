import { apiClient, fail } from '@/lib/api';
import { one } from '@/lib/db';
import { publicVerification } from '@/lib/webhooks';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const client = await apiClient(request);
  if (!client) return fail(401, 'unauthorized', 'Clé API invalide.');
  const v = await one('SELECT * FROM verifications WHERE id=$1 AND api_client_id=$2', [(await params).id, client.id]);
  return v ? Response.json(publicVerification(v)) : fail(404, 'not_found', 'Vérification introuvable.');
}
