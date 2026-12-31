/** Nos produits sont des applications maison : l'accès est accordé sans écran intermédiaire. */
export async function GET(request: Request) {
  const res = await fetch(`${process.env.LOGTO_INTERNAL_URL ?? 'http://localhost:3301'}/api/interaction/consent`, {
    method: 'POST', redirect: 'manual',
    headers: { 'content-type': 'application/json', cookie: request.headers.get('cookie') ?? '' }, body: '{}',
  });
  const body = (await res.json().catch(() => null)) as { redirectTo?: string } | null;
  const headers = new Headers({ location: body?.redirectTo ?? '/connexion?error=1', 'cache-control': 'no-store' });
  for (const cookie of res.headers.getSetCookie()) headers.append('set-cookie', cookie);
  return new Response(null, { status: 303, headers });
}
