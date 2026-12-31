'use server';
import { revalidatePath } from 'next/cache';
import { requireUser } from '@/lib/auth';
import { issueClient } from '@/lib/clients';
import { audit, one, pool } from '@/lib/db';
import { PLANS } from '@/lib/plans';
import { token } from '@/lib/crypto';

const mine = (userId: string) => one('SELECT id, product FROM api_clients WHERE owner_user_id=$1 ORDER BY created_at LIMIT 1', [userId]);

/** La clé n'est renvoyée qu'à cet appel : seule son empreinte est conservée. */
export async function createKey(): Promise<{ apiKey: string }> {
  const user = await requireUser('/api/cle');
  const existing = await mine(user.id);
  const product = existing?.product ?? `ent-${token(8).toLowerCase().replace(/[^a-z0-9]/g, '')}`;
  const { apiKey } = await issueClient(user.id, product, null);
  await pool.query('UPDATE api_clients SET owner_user_id=$2 WHERE product=$1', [product, user.id]);
  revalidatePath('/api/cle');
  return { apiKey };
}

export async function requestPlan(form: FormData) {
  const user = await requireUser('/api/cle');
  const plan = PLANS.find((p) => p.id === form.get('plan'));
  const client = await mine(user.id);
  if (!plan || !client) return;
  await pool.query('UPDATE api_clients SET plan_requested=$2 WHERE id=$1', [client.id, plan.id]);
  await audit(user.id, 'api_client.plan_request', plan.id);
  revalidatePath('/api/cle');
}
