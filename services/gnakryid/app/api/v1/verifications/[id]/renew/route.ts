import { apiClient, fail } from '@/lib/api';
import { base } from '@/lib/auth';
import { one } from '@/lib/db';
import { createVerification } from '@/lib/verifications';
import { pool } from '@/lib/db';
import { publicVerification } from '@/lib/webhooks';

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const client = await apiClient(request);
  if (!client) return fail(401, 'unauthorized', 'Clé API invalide.');
  const key = request.headers.get('idempotency-key');
  if (!key) return fail(400, 'idempotency_key_required', 'L’en-tête Idempotency-Key est obligatoire.');
  const old = await one('SELECT * FROM verifications WHERE id=$1 AND api_client_id=$2', [(await params).id, client.id]);
  if (!old) return fail(404, 'not_found', 'Vérification introuvable.');
  const v = await createVerification(client.id, key, { external_id: old.external_id, gnakry_id: old.owner_user_id ?? undefined, return_url: old.return_url ?? undefined });
  await pool.query('UPDATE verifications SET business_id=$2 WHERE id=$1 AND business_id IS NULL', [v.id, old.business_id]);
  return Response.json({ ...publicVerification({ ...v, business_id: old.business_id }), url: `${base()}/verification/${v.id}` }, { status: 201 });
}
