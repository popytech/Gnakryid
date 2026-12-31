/** Relaie un appel du navigateur au serveur d'identité, cookies compris. */
export async function forward(request: Request, path: string, body: string) {
  const headers = new Headers({ 'content-type': 'application/json' });
  for (const name of ['cookie', 'user-agent', 'x-forwarded-for']) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const res = await fetch(`${process.env.LOGTO_INTERNAL_URL ?? 'http://localhost:3301'}/api/experience${path}`, { method: 'POST', headers, body, redirect: 'manual' });
  const out = new Headers({ 'content-type': res.headers.get('content-type') ?? 'application/json', 'cache-control': 'no-store' });
  for (const cookie of res.headers.getSetCookie()) out.append('set-cookie', cookie);
  return new Response(res.status === 204 ? null : await res.text(), { status: res.status, headers: out });
}
export const refusal = (message: string) => Response.json({ code: 'gnakry.limit', message }, { status: 429 });
