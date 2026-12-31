import Link from 'next/link';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { requireUser } from '@/lib/auth';
import { one } from '@/lib/db';
import { FREE_CHECKS, gnf, PLANS } from '@/lib/plans';
import { requestPlan } from './actions';
import { KeyBox } from './KeyBox';

export default async function Page({ searchParams }: { searchParams: Promise<{ forfait?: string }> }) {
  const { forfait } = await searchParams;
  const user = await requireUser(forfait ? `/api/cle?forfait=${encodeURIComponent(forfait)}` : '/api/cle');
  const client = await one(
    `SELECT c.plan, c.plan_requested, c.revoked_at,
      (SELECT count(*)::int FROM identity_checks WHERE api_client_id=c.id AND status<>'error') AS total,
      (SELECT count(*)::int FROM identity_checks WHERE api_client_id=c.id AND status<>'error' AND created_at>=date_trunc('month',now())) AS month,
      (SELECT coalesce(sum(price_gnf),0)::bigint FROM identity_checks WHERE api_client_id=c.id AND status<>'error' AND created_at>=date_trunc('month',now())) AS due
     FROM api_clients c WHERE c.owner_user_id=$1 ORDER BY c.created_at LIMIT 1`, [user.id]);
  const card = 'rounded-[20px] border bg-card p-6 sm:p-8';
  const name = (id: string | null) => PLANS.find((p) => p.id === id)?.name;
  return (
    <div className="min-h-screen bg-page">
      <header className="flex h-20 items-center justify-between border-b bg-card px-4 sm:px-12">
        <Brand href="/api" />
        <Button variant="outline" asChild><Link href="/compte">Mon compte</Link></Button>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-4 py-10">
        <h1 className="title text-3xl">Votre clé API</h1>
        <section className={card}>
          <p className="text-sm leading-relaxed">{client ? 'Votre clé est active. Pour des raisons de sécurité, elle n’est jamais réaffichée.' : `Créez votre clé : ${FREE_CHECKS} vérifications sont offertes.`}</p>
          <KeyBox exists={!!client} />
        </section>
        {client && (
          <>
            <section className={`${card} grid gap-6 sm:grid-cols-3`} aria-label="Consommation">
              {[[`${client.total}`, 'vérifications au total'], [`${client.month}`, 'ce mois-ci'], [gnf(Number(client.due)), 'à régler ce mois-ci']].map(([value, label]) => (
                <div key={label}><p className="title text-2xl">{value}</p><p className="text-[13px] text-muted">{label}</p></div>
              ))}
            </section>
            <section className={card}>
              <h2 className="title text-xl">Forfait</h2>
              <p className="mt-2 text-sm">{client.plan ? `Forfait actif : ${name(client.plan)}.` : `Aucun forfait actif. ${Math.max(0, FREE_CHECKS - client.total)} vérifications offertes restantes.`}
                {client.plan_requested && ` Demande en cours : ${name(client.plan_requested)}. Notre équipe vous contacte pour le règlement.`}</p>
              <form action={requestPlan} className="mt-4 flex flex-col gap-3 sm:flex-row">
                <select name="plan" aria-label="Forfait" defaultValue={name(forfait ?? null) ? forfait : 'starter'} className="h-[52px] flex-1 rounded-lg border border-input bg-card px-3 text-sm text-heading">
                  {PLANS.map((p) => <option key={p.id} value={p.id}>{p.name} : {gnf(p.price)} par mois</option>)}
                </select>
                <Button size="lg">Demander ce forfait</Button>
              </form>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
