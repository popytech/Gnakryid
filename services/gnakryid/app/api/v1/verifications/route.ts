import { apiClient, fail } from '@/lib/api';
import { direct } from '@/lib/direct';
import { base } from '@/lib/auth';
import { CreateBody, createVerification } from '@/lib/verifications';
import { publicVerification } from '@/lib/webhooks';

export async function POST(request: Request) {
  const client = await apiClient(request);
  if (!client) return fail(401, 'unauthorized', 'Clé API invalide.');
  const key = request.headers.get('idempotency-key');
  const raw = await request.json().catch(() => null);
  if (raw?.type) return direct(client, key?.slice(0, 200) ?? null, raw);
  if (!key || key.length > 200) return fail(400, 'idempotency_key_required', 'L’en-tête Idempotency-Key est obligatoire.');
  const body = CreateBody.safeParse(raw);
  if (!body.success) return fail(400, 'invalid_body', 'Corps de requête invalide.');
  const v = await createVerification(client.id, key, body.data);
  return Response.json({ ...publicVerification(v), url: `${base()}/verification/${v.id}` }, { status: 201 });
}
