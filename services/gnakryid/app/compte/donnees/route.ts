import { exportData } from '@/lib/account';
import { currentUser } from '@/lib/auth';

export async function GET() {
  const user = await currentUser();
  if (!user) return new Response('Connexion requise', { status: 401 });
  return new Response(JSON.stringify(await exportData(user.id), null, 2), {
    headers: { 'content-type': 'application/json', 'content-disposition': 'attachment; filename="mes-donnees-gnakryid.json"', 'cache-control': 'no-store' },
  });
}
