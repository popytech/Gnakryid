import { Lock } from 'lucide-react';
import { Heading, List, Messages } from '@/components/account/row';
import { VerifyBanner } from '@/components/account/verify-banner';
import { Status } from '@/components/brand';
import { Field } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { identityOf } from '@/lib/identity';
import { STATUS_LABELS } from '@/lib/labels';
import { businessAction, inviteAction, roleAction } from '../actions';
import { RevealNumber } from './RevealNumber';

const select = 'h-[52px] rounded-lg border border-input bg-card px-3 text-sm text-heading';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string }> }) {
  const user = await requireUser('/compte/identite');
  const { erreur, info } = await searchParams;
  const [identity, businesses, members, verifications] = await Promise.all([
    identityOf(user.id),
    q('SELECT b.id, b.name, m.role FROM businesses b JOIN memberships m ON m.business_id=b.id WHERE m.user_id=$1 ORDER BY b.created_at', [user.id]),
    q(`SELECT m.business_id, m.user_id, m.role, u.name, u.email FROM memberships m JOIN users u ON u.id=m.user_id
       WHERE m.business_id IN (SELECT business_id FROM memberships WHERE user_id=$1 AND role IN ('owner','admin')) AND m.user_id<>$1`, [user.id]),
    q('SELECT id, status, expires_at FROM verifications WHERE owner_user_id=$1 ORDER BY created_at DESC', [user.id]),
  ]);
  const { row, state } = identity;
  return (
    <>
      <Heading title="Identité" extra={<Status state={state} />} text="Vérifiez votre identité une fois, utilisez-la dans tous les produits GNAKRY." />
      <Messages erreur={erreur} info={info} />
      {(state === 'none' || state === 'refused') && (
        <VerifyBanner refused={state === 'refused' ? row?.reason : null}
          text="Une pièce d’identité ou un passeport, et une photo de vous avec la pièce. Comptez environ 3 minutes. L’IA analyse votre dossier, sans attente." />
      )}
      {state === 'processing' && <p className="rounded-[22px] border bg-card p-7">Votre dossier est en cours d’analyse. Le résultat arrive par SMS ou par e-mail.</p>}
      {state === 'verified' && row && (
        <dl className="divide-y divide-line rounded-[20px] border bg-card text-sm">
          {[['Nom sur la pièce', row.full_name], ['Vérifiée le', new Date(row.created_at).toLocaleDateString('fr-FR')],
            ['Pièce valable jusqu’au', row.expires_on ? new Date(row.expires_on).toLocaleDateString('fr-FR') : null]].filter(([, v]) => v).map(([k, v]) => (
            <div key={k as string} className="flex flex-wrap justify-between gap-2 px-6 py-4"><dt className="text-muted">{k}</dt><dd className="font-semibold text-heading">{v}</dd></div>
          ))}
          {row.id_number_last && <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-3"><dt className="text-muted">Numéro de pièce</dt><dd><RevealNumber last={row.id_number_last} /></dd></div>}
        </dl>
      )}
      <p className="mt-6 flex gap-3.5 text-sm leading-relaxed text-muted"><Lock aria-hidden className="size-5 shrink-0" />Vos documents sont conservés de façon chiffrée. Votre numéro de pièce n’est jamais affiché en entier sans votre accord.</p>

      <h2 className="mt-11 text-xl font-semibold">Vos entreprises</h2>
      <p className="mb-4 mt-1 text-[14.5px] text-muted">Ajoutez une entreprise, invitez votre équipe et suivez ses vérifications.</p>
      <List>
        {verifications.map((v) => (
          <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 text-sm">
            <span className="font-semibold text-heading">Vérification d’entreprise : {STATUS_LABELS[v.status]}{v.expires_at && ` jusqu’au ${new Date(v.expires_at).toLocaleDateString('fr-FR')}`}</span>
            <Button variant="outline" asChild><a href={`/verification/${v.id}`}>{v.status === 'needs_correction' ? 'Renvoyer la pièce' : 'Ouvrir'}</a></Button>
          </div>
        ))}
        {businesses.map((b) => (
          <div key={b.id} className="space-y-3 px-6 py-4">
            <p className="font-semibold text-heading">{b.name} <span className="ml-2 text-xs font-medium text-muted">{{ owner: 'Propriétaire', admin: 'Administrateur', member: 'Membre' }[b.role as 'owner']}</span></p>
            {members.filter((m) => m.business_id === b.id).map((m) => (
              <form key={m.user_id} action={roleAction.bind(null, b.id, m.user_id)} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="break-all">{m.name ?? m.email}</span>
                <select name="role" aria-label="Rôle" defaultValue={m.role} className={select}><option value="admin">Administrateur</option><option value="member">Membre</option></select>
                <Button variant="ghost">Appliquer</Button>
              </form>
            ))}
            {b.role !== 'member' && (
              <form action={inviteAction.bind(null, b.id)} className="flex flex-wrap items-end gap-2">
                <div className="min-w-48 flex-1"><Field name="email" label="Inviter un membre" type="email" required /></div>
                <select name="role" aria-label="Rôle" className={select}><option value="member">Membre</option><option value="admin">Administrateur</option></select>
                <Button size="lg" variant="outline">Inviter</Button>
              </form>
            )}
          </div>
        ))}
        <form action={businessAction} className="flex flex-wrap items-end gap-3 px-6 py-4"><div className="min-w-48 flex-1"><Field name="name" label="Nouvelle entreprise" required /></div><Button size="lg" variant="outline">Ajouter</Button></form>
      </List>
    </>
  );
}
