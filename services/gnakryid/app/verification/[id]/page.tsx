import { Alert, Field, Shell } from '@/components/shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { requireUser } from '@/lib/auth';
import { one, q } from '@/lib/db';
import { CONSENT, documentsOf, hasConsent, missingDocuments, newGesture, ownVerification, TYPES } from '@/lib/dossier';
import { GESTURES } from '@/lib/face';
import { DOC_LABELS, STATUS_LABELS } from '@/lib/labels';
import { signedLink } from '@/lib/storage';
import { acceptAction, appealAction, businessAction, liveAction, submitAction, uploadAction } from './actions';
import { LiveCapture } from './LiveCapture';

export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/verification/${id}`);
  const v = await ownVerification(id, user.id).catch(() => null);
  if (!v) return <Shell title="Dossier introuvable">Ce lien n’est pas associé à votre compte.</Shell>;
  const { erreur } = await searchParams;
  const [accepted, selfie, docs, business, people] = await Promise.all([
    hasConsent(id, 'data'), hasConsent(id, 'selfie'), documentsOf(id),
    v.business_id ? one('SELECT * FROM businesses WHERE id=$1', [v.business_id]) : null,
    v.business_id ? q('SELECT * FROM persons WHERE business_id=$1', [v.business_id]) : [],
  ]);
  const editable = ['draft', 'needs_correction', 'rejected'].includes(v.status);
  const missing = missingDocuments(v, docs);
  const gesture = newGesture();
  const has = (t: string) => docs.some((d) => d.type === t && d.status !== 'rejected');
  const idReady = has('passport') || (has('id_front') && has('id_back'));
  const representative = people.find((p) => p.role === 'representative')?.full_name;
  const shown = TYPES.filter((t) => missing.includes(t) || docs.some((d) => d.type === t) || (t === 'passport' && missing.includes('id_front')) || (t === 'address' && v.status === 'rejected'));

  return (
    <Shell title="Vérification de votre entreprise" subtitle="Déposez vos pièces, l’analyse est automatique. Vous pouvez quitter et reprendre plus tard.">
      <Badge>{STATUS_LABELS[v.status]}</Badge>
      {erreur && <Alert>{erreur}</Alert>}
      {v.message && <Alert tone="info">{v.message}</Alert>}
      {v.status === 'verified' && <Card><CardContent className="pt-6">Vérification valable jusqu’au {new Date(v.expires_at).toLocaleDateString('fr-FR')}.</CardContent></Card>}

      {!accepted && (
        <Card><CardHeader><CardTitle>Votre accord</CardTitle></CardHeader><CardContent className="space-y-4">
          <p className="text-sm">{CONSENT.data.text}</p>
          <form action={acceptAction.bind(null, id, 'data')}><Button>J’accepte</Button></form>
        </CardContent></Card>
      )}

      {accepted && editable && (
        <Card><CardContent className="p-6">
          {/* Replié une fois enregistré : les pièces restent à portée de main sur téléphone. */}
          <details open={!business}>
          <summary className="cursor-pointer text-lg font-semibold">1. Votre entreprise{business && <Badge className="ml-2">Enregistrée</Badge>}</summary>
          <div className="mt-5">
          <form action={businessAction.bind(null, id)} className="grid gap-4 sm:grid-cols-2">
            <Field name="name" label="Dénomination (comme sur le RCCM)" defaultValue={business?.name} required />
            <Field name="legal_form" label="Forme juridique" defaultValue={business?.legal_form} required />
            <Field name="nif" label="NIF" defaultValue={business?.nif} />
            <Field name="activity" label="Activité" defaultValue={business?.activity} required />
            <Field name="website" label="Site ou page (facultatif)" defaultValue={business?.website} />
            <Field name="address" label="Adresse" defaultValue={business?.address} required />
            <Field name="monthly_volume" label="Volume mensuel estimé (GNF)" type="number" min={0} defaultValue={business?.monthly_volume} required />
            <Field name="representative" label="Nom complet du représentant (vous)" defaultValue={representative ?? user.name ?? ''} required />
            <label className="text-sm font-medium">Êtes-vous le dirigeant ?
              <select name="director" defaultValue={v.declarant_is_director ? 'oui' : 'non'} className="mt-1 h-10 w-full rounded-md border bg-white px-3">
                <option value="oui">Oui</option><option value="non">Non, j’ai un pouvoir signé</option>
              </select>
            </label>
            <label className="text-sm font-medium">Bénéficiaires effectifs (25 % ou plus)
              <textarea name="owners" rows={3} className="mt-1 w-full rounded-md border p-3" placeholder="Nom complet : 60"
                defaultValue={people.filter((p) => p.role === 'beneficial_owner').map((p) => `${p.full_name} : ${Number(p.share)}`).join('\n')} />
            </label>
            <div className="sm:col-span-2"><Button>Enregistrer</Button></div>
          </form>
          </div>
          </details>
        </CardContent></Card>
      )}

      {accepted && business && (
        <Card><CardHeader><CardTitle>2. Vos pièces</CardTitle></CardHeader><CardContent className="space-y-5">
          <p className="text-sm text-muted">PDF, JPG ou PNG, 10 Mo maximum. Carte d’identité (recto et verso) ou passeport.</p>
          {shown.filter((t) => t !== 'held_id').map((type) => {
            const d = docs.find((x) => x.type === type);
            return (
              <div key={type} className="border-b pb-4 last:border-0">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium">{DOC_LABELS[type]}</span>
                  {d && <span className="flex items-center gap-3 text-sm">
                    <Badge>{d.status === 'rejected' ? 'À renvoyer' : 'Reçue'}</Badge>
                    <a className="underline" href={signedLink(d.id, user.id)} target="_blank">Voir</a>
                  </span>}
                </div>
                {d?.reject_reason && <p className="mt-1 text-sm text-red-600">{d.reject_reason}</p>}
                {editable && (!d || d.status !== 'accepted' || v.status === 'rejected') && (
                  <form action={uploadAction.bind(null, id, type)} className="mt-2 flex flex-wrap gap-2">
                    <input type="file" name="file" required accept="application/pdf,image/jpeg,image/png" aria-label={DOC_LABELS[type]} className="text-sm" />
                    <Button variant="outline" size="sm">Envoyer</Button>
                  </form>
                )}
              </div>
            );
          })}
          {editable && (
            <div>
              <p className="mb-2 font-medium">{DOC_LABELS.held_id} {docs.some((d) => d.type === 'held_id' && d.status !== 'rejected') && <Badge>Reçue</Badge>}</p>
              {!idReady ? (
                <p className="text-sm text-muted">Déposez d’abord votre carte d’identité (recto et verso) ou votre passeport.</p>
              ) : selfie ? <LiveCapture key={Math.random()} action={liveAction.bind(null, id)} gesture={gesture} label={GESTURES[gesture]} /> : (
                <form action={acceptAction.bind(null, id, 'selfie')} className="space-y-3">
                  <p className="text-sm">{CONSENT.selfie.text}</p><Button variant="outline">J’accepte la photo</Button>
                </form>
              )}
            </div>
          )}
        </CardContent></Card>
      )}

      <div className="flex flex-wrap gap-3">
        {accepted && business && ['draft', 'needs_correction'].includes(v.status) && (
          <form action={submitAction.bind(null, id)}><Button size="lg" disabled={missing.length > 0}>Envoyer mon dossier</Button></form>
        )}
        {v.status === 'rejected' && !v.appealed && <form action={appealAction.bind(null, id)}><Button size="lg">Déposer un recours</Button></form>}
        {['verified', 'rejected', 'expired'].includes(v.status) && <Button variant="outline" asChild><a href={`/api/v1/verifications/${id}/report`}>Rapport PDF</a></Button>}
        {v.return_url && <Button variant="ghost" asChild><a href={v.return_url}>Retourner sur {v.product}</a></Button>}
      </div>
    </Shell>
  );
}
