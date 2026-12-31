import { currentUser } from '@/lib/auth';
import { audit, one } from '@/lib/db';
import { checkLink, load } from '@/lib/storage';

/** Seul le marchand propriétaire ouvre ses pièces : lien signé de 5 minutes, chaque ouverture journalisée. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const url = new URL(request.url);
  const actor = url.searchParams.get('actor') ?? '';
  const user = await currentUser();
  if (!user || user.id !== actor || !checkLink(id, actor, Number(url.searchParams.get('exp')), url.searchParams.get('sig') ?? ''))
    return new Response('Lien expiré ou non autorisé.', { status: 403 });
  const d = await one(
    `SELECT d.path, d.mime FROM documents d JOIN verifications v ON v.id=d.verification_id
     WHERE d.id=$1 AND v.owner_user_id=$2 AND d.deleted_at IS NULL`, [id, user.id]);
  if (!d) return new Response('Introuvable.', { status: 404 });
  await audit(user.id, 'document.open', id);
  return new Response(new Uint8Array(await load(d.path)), { headers: { 'content-type': d.mime, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } });
}
