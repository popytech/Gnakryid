/** Superviseur : indicateurs, seuils, pause. Il n'examine aucun dossier et ne change aucune décision. */
import { revalidatePath } from 'next/cache';
import { Field, Shell } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireInternal } from '@/lib/auth';
import { audit, one, saveSetting, setting } from '@/lib/db';
import { paused, thresholds } from '@/lib/pipeline';
import { DEFAULT_THRESHOLDS } from '@/lib/rules';

const LABELS: Record<keyof typeof DEFAULT_THRESHOLDS, string> = {
  medium: 'Seuil de risque moyen', high: 'Seuil de risque élevé', minConfidence: 'Confiance minimale (0 à 1)', maxFailures: 'Échecs avant refus',
  ownershipShare: 'Seuil de détention (%)', maxRejectRate: 'Taux de refus maximal (0 à 1)', maxDisagreementRate: 'Taux de désaccord maximal (0 à 1)', breakerSample: 'Décisions observées pour la pause',
};

async function save(form: FormData) {
  'use server';
  const user = await requireInternal('supervisor', '/supervision');
  const values = Object.fromEntries(Object.keys(DEFAULT_THRESHOLDS).map((k) => {
    const n = Number(form.get(k));
    return [k, Number.isFinite(n) && n >= 0 ? n : DEFAULT_THRESHOLDS[k as keyof typeof DEFAULT_THRESHOLDS]];
  }));
  await saveSetting('thresholds', values);
  await audit(user.id, 'thresholds.update', JSON.stringify(values));
  revalidatePath('/supervision');
}
async function toggle(key: 'pause' | 'silent', on: boolean) {
  'use server';
  const user = await requireInternal('supervisor', '/supervision');
  await saveSetting(key, { on, reason: on ? 'Décision du superviseur.' : '' });
  await audit(user.id, `${key}.${on ? 'on' : 'off'}`);
  revalidatePath('/supervision');
}

export default async function Page() {
  await requireInternal('supervisor', '/supervision');
  const [s, t, p, silent] = await Promise.all([
    one(`SELECT count(*)::int AS total,
      count(*) FILTER (WHERE decision='verified')::int AS verified, count(*) FILTER (WHERE decision='rejected')::int AS rejected,
      count(*) FILTER (WHERE (rules->>'disagreement')='true')::int AS disagreement,
      (SELECT round(avg(extract(epoch FROM d2.created_at - v.submitted_at)))::int FROM decisions d2 JOIN verifications v ON v.id=d2.verification_id) AS seconds
      FROM decisions`),
    thresholds(), paused(), setting('silent', { on: true }),
  ]);
  const pct = (n: number) => (s!.total ? `${Math.round((100 * n) / s!.total)} %` : '—');
  return (
    <Shell title="Supervision" subtitle="Indicateurs du système. Aucune décision ne se modifie à la main.">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[['Décisions', s!.total], ['Validées', pct(s!.verified)], ['Refusées', pct(s!.rejected)], ['Désaccords', pct(s!.disagreement)], ['Délai moyen', s!.seconds ? `${s!.seconds} s` : '—']].map(([l, n]) => (
          <Card key={l}><CardContent className="pt-6"><p className="text-2xl font-semibold">{n}</p><p className="text-sm text-muted">{l}</p></CardContent></Card>
        ))}
      </div>
      <Card><CardHeader><CardTitle>État du service</CardTitle></CardHeader><CardContent className="space-y-4">
        <form action={toggle.bind(null, 'pause', !p.on)} className="flex flex-wrap items-center gap-3">
          <span>{p.on ? `Décisions en pause. ${p.reason ?? ''}` : 'Décisions actives.'}</span>
          <Button variant={p.on ? 'default' : 'outline'}>{p.on ? 'Reprendre' : 'Mettre en pause'}</Button>
        </form>
        <form action={toggle.bind(null, 'silent', !silent.on)} className="flex flex-wrap items-center gap-3">
          <span>{silent.on ? 'Pilote silencieux : les décisions n’ont aucun effet.' : 'Les décisions sont appliquées.'}</span>
          <Button variant="outline">{silent.on ? 'Ouvrir le service' : 'Revenir au pilote'}</Button>
        </form>
      </CardContent></Card>
      <Card><CardHeader><CardTitle>Seuils</CardTitle></CardHeader><CardContent>
        <form action={save} className="grid gap-4 sm:grid-cols-2">
          {(Object.keys(DEFAULT_THRESHOLDS) as (keyof typeof DEFAULT_THRESHOLDS)[]).map((k) => <Field key={k} name={k} label={LABELS[k]} type="number" step="any" min={0} defaultValue={t[k]} />)}
          <div className="sm:col-span-2"><Button>Enregistrer les seuils</Button></div>
        </form>
      </CardContent></Card>
    </Shell>
  );
}
