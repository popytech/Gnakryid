import { NextResponse, type NextRequest } from 'next/server';
import { cookieOptions, startLogin } from '@/lib/auth';

export async function GET(request: NextRequest) {
  const p = request.nextUrl.searchParams;
  const { url, tx } = await startLogin(p.get('next') ?? '/compte', p.get('mfa') ? { prompt: 'login consent', acr_values: 'urn:logto:acr:mfa' } : {});
  const res = NextResponse.redirect(url);
  res.cookies.set('gid_tx', tx, cookieOptions(600));
  return res;
}
