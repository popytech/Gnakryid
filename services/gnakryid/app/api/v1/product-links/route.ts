import { z } from 'zod';
import { apiClient, fail } from '@/lib/api';
import { pool } from '@/lib/db';

/** Chaque produit déclare le rattachement et l'existence d'un solde ou reversement ouvert. */
const Body = z.object({ gnakry_id: z.string().min(1), local_id: z.string().min(1).max(100), open_balance: z.boolean().default(false) });

export async function PUT(request: Request) {
  const client = await apiClient(request);
  if (!client) return fail(401, 'unauthorized', 'Clé API invalide.');
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return fail(400, 'invalid_body', 'Corps invalide.');
  const { gnakry_id, local_id, open_balance } = body.data;
  await pool.query(`INSERT INTO users (id) VALUES ($1) ON CONFLICT DO NOTHING`, [gnakry_id]);
  await pool.query(
    `INSERT INTO product_links (user_id,product,local_id,open_balance) VALUES ($1,$2,$3,$4)
     ON CONFLICT (user_id,product) DO UPDATE SET local_id=$3, open_balance=$4`, [gnakry_id, client.product, local_id, open_balance]);
  return new Response(null, { status: 204 });
}
