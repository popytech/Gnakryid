import { NextResponse, type NextRequest } from 'next/server';
import { base, cookieOptions, finishLogin } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const tx = request.cookies.get('gid_tx')?.value;
  try {
    if (!tx) throw new Error('transaction expirée');
    const url = new URL(`${base()}/auth/callback${request.nextUrl.search}`);
    const { session, next } = await finishLogin(url, tx, request.headers.get('user-agent') ?? 'Appareil inconnu');
    const res = NextResponse.redirect(new URL(next, base()));
    res.cookies.set('gid_session', session, cookieOptions(12 * 3600));
    res.cookies.delete('gid_tx');
    return res;
  } catch (e) {
    console.error('connexion', (e as Error).message);
    return NextResponse.redirect(new URL('/connexion?error=1', base()));
  }
}
