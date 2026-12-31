/** Point d'entrée des connecteurs « HTTP SMS » et « HTTP email » du serveur d'identité. */
import { safeEqual } from './crypto';
import { one } from './db';
import { counter } from './queue';
import { relay, RelayError } from './relay';

export async function connector(request: Request, type: 'sms' | 'email') {
  const expected = `Bearer ${process.env.RELAY_TOKEN ?? ''}`;
  if (!process.env.RELAY_TOKEN || !safeEqual(request.headers.get('authorization') ?? '', expected))
    return Response.json({ message: 'Non autorisé' }, { status: 401 });
  const b = await request.json().catch(() => null);
  const code = b?.payload?.code;
  if (typeof b?.to !== 'string' || typeof code !== 'string') return Response.json({ message: 'Requête invalide' }, { status: 400 });
  try {
    const { channel } = await relay({ to: b.to, type, code, ip: b.ip }, counter, undefined, undefined, async (kind, to) => Boolean(await one(
      `SELECT 1 FROM users WHERE ${kind === 'sms' ? 'phone' : 'email'}=$1 AND preferences->'channels'->>$2='false'`, [to, kind])));
    return Response.json({ sent: channel });
  } catch (e) {
    if (e instanceof RelayError) return Response.json({ message: e.message }, { status: e.status });
    throw e;
  }
}
