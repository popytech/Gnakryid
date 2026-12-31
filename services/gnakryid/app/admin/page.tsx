/** Administrateur technique : accès et clés API. Aucun accès aux documents. */
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Alert, Field, Shell } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireInternal } from '@/lib/auth';
import { issueClient } from '@/lib/clients';
import { audit, pool, q } from '@/lib/db';

async function issue(form: FormData) {
  'use server';
  const user = await requireInternal('tech_admin', '/admin');
  const r = await issueClient(user.id, String(form.get('product')), String(form.get('url')) || null);
  (await cookies()).set('gid_once', JSON.stringify(r), { httpOnly: true, path: '/admin', maxAge: 60, sameSite: 'strict' });
  redirect('/admin');
}
async function revoke(id: string) {
  'use server';
  const user = await requireInternal('tech_admin', '/admin');
  await pool.query('UPDATE api_clients SET revoked_at=now() WHERE id=$1', [id]);
  await audit(user.id, 'api_client.revoke', id);
  revalidatePath('/admin');
}

async function plan(id: string, value: string | null) {
  'use server';
  const user = await requireInternal('tech_admin', '/admin');
  await pool.query('UPDATE api_clients SET plan=$2, plan_requested=NULL WHERE id=$1', [id, value]);
  await audit(user.id, 'api_client.plan', `${id}:${value ?? 'aucun'}`);
  revalidatePath('/admin');
}

export default async function Page() {
  await requireInternal('tech_admin', '/admin');
  const once = (await cookies()).get('gid_once')?.value;
  const [clients, logs] = await Promise.all([
    q('SELECT id, product, webhook_url, revoked_at, owner_user_id, plan, plan_requested FROM api_clients ORDER BY product'),
    q('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50'),
  ]);
  return (
    <Shell title="Administration technique" subtitle="Accès des produits et journal.">
      {once && <Alert tone="info">Copiez maintenant, ces valeurs ne seront plus affichées : {once}</Alert>}
      <Card><CardHeader><CardTitle>Produits</CardTitle></CardHeader><CardContent className="space-y-4">
        {clients.map((c) => (
          <form key={c.id} action={revoke.bind(null, c.id)} className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
            <span>{c.product} — {c.webhook_url ?? 'sans webhook'} {c.revoked_at && '(révoqué)'}</span>
            {!c.revoked_at && <Button variant="outline" size="sm">Révoquer</Button>}
          </form>
        ))}
        {clients.filter((c) => c.plan || c.plan_requested).map((c) => (
          <div key={`p${c.id}`} className="flex flex-wrap items-center gap-3 border-b pb-2 text-sm">
            <span>{c.product} : forfait {c.plan ?? 'aucun'}{c.plan_requested && `, demandé : ${c.plan_requested}`}</span>
            {c.plan_requested && <form action={plan.bind(null, c.id, c.plan_requested)}><Button size="sm">Activer après paiement</Button></form>}
            {c.plan && <form action={plan.bind(null, c.id, null)}><Button size="sm" variant="outline">Arrêter le forfait</Button></form>}
          </div>
        ))}
        <form action={issue} className="grid gap-3 sm:grid-cols-3">
          <Field name="product" label="Produit" required pattern="[a-z0-9-]{2,30}" />
          <Field name="url" label="Adresse du webhook" type="url" />
          <div className="self-end"><Button>Créer ou renouveler la clé</Button></div>
        </form>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Journal (50 derniers)</CardTitle></CardHeader><CardContent className="overflow-x-auto text-xs">
        <table className="w-full"><tbody>{logs.map((l) => (
          <tr key={l.id} className="border-b"><td className="py-1 pr-3">{new Date(l.created_at).toLocaleString('fr-FR')}</td><td className="pr-3">{l.actor}</td><td className="pr-3">{l.action}</td><td>{l.object}</td></tr>
        ))}</tbody></table>
      </CardContent></Card>
    </Shell>
  );
}
