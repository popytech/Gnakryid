import { encrypt, sha256, token } from './crypto';
import { audit, pool } from './db';

/** La clé et le secret ne sont montrés qu'une fois ; seule l'empreinte de la clé est conservée. */
export async function issueClient(actor: string, product: string, webhookUrl: string | null) {
  if (!/^[a-z0-9-]{2,30}$/.test(product)) throw new Error('Nom de produit invalide');
  const apiKey = `gid_${product}_${token(32)}`, secret = token(32);
  await pool.query(
    `INSERT INTO api_clients (product,key_hash,webhook_url,webhook_secret_enc) VALUES ($1,$2,$3,$4)
     ON CONFLICT (product) DO UPDATE SET key_hash=$2, webhook_url=$3, webhook_secret_enc=$4, revoked_at=NULL`,
    [product, sha256(apiKey), webhookUrl, encrypt(Buffer.from(secret))]);
  await audit(actor, 'api_client.issue', product);
  return { apiKey, secret };
}
