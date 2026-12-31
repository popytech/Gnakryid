import { currentUser } from '@/lib/auth';
import { load } from '@/lib/storage';

export async function GET() {
  const user = await currentUser();
  if (!user?.photo_path) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(await load(user.photo_path)), { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400' } });
}
