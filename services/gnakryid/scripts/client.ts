import { issueClient } from '../lib/clients';
import { pool } from '../lib/db';

const [product, url] = process.argv.slice(2);
if (!product) throw new Error('Usage : tsx --env-file=.env scripts/client.ts <produit> [url-webhook]');
const { apiKey, secret } = await issueClient('script', product, url ?? null);
console.log(`GNAKRYID_API_KEY=${apiKey}\nGNAKRYID_WEBHOOK_SECRET=${secret}`);
await pool.end();
