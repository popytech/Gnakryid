import { NextResponse } from 'next/server';
import * as oidc from 'openid-client';
import { base, currentUser, oidcConfig, sameOrigin } from '@/lib/auth';
import { pool } from '@/lib/db';

export async function POST(request: Request) {
  if (!(await sameOrigin())) return new Response('Origine refusée', { status: 403 });
  const user = await currentUser();
  if (user) await pool.query('UPDATE sessions SET ended_at=now() WHERE id=$1', [user.sessionId]);
  const target = user
    ? oidc.buildEndSessionUrl(await oidcConfig(), { id_token_hint: user.idToken, post_logout_redirect_uri: `${base()}/` })
    : new URL('/', base());
  const res = NextResponse.redirect(target, 303);
  res.cookies.delete('gid_session');
  return res;
}
