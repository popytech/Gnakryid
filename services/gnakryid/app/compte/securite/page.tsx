import { ChevronRight, KeyRound, Mail, MessageCircle, MessageSquare, Monitor, Smartphone } from 'lucide-react';
import QRCode from 'qrcode';
import { EditRow, Heading, List, Messages, Row, RowBody } from '@/components/account/row';
import { Toggle } from '@/components/account/toggle';
import { Field } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { hasTotp } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { device } from '@/lib/device';
import { totpUri } from '@/lib/totp';
import { channelAction, closeAction, deactivateAction, deleteAction, totpCancelAction, totpConfirmAction, totpDisableAction, totpSecret, totpStartAction } from '../actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string }> }) {
  const user = await requireUser('/compte/securite');
  const { erreur, info } = await searchParams;
  const [sessions, totpOn, secret] = await Promise.all([
    q('SELECT id, device, last_seen_at FROM sessions WHERE user_id=$1 AND ended_at IS NULL AND expires_at>now() ORDER BY last_seen_at DESC', [user.id]),
    hasTotp(user.id).catch(() => false), totpSecret(),
  ]);
  const channels = user.preferences.channels ?? {};
  const qr = secret && !totpOn ? await QRCode.toDataURL(totpUri(secret, user.email ?? user.phone ?? 'compte'), { margin: 1, width: 200 }) : null;
  return (
    <>
      <Heading title="Sécurité et connexion" text="Gérez la façon dont vous vous connectez à GNAKRY et à ses applications." />
      <Messages erreur={erreur} info={info} />
      <h2 className="text-xl font-semibold">Connexion et vérification</h2>
      <p className="mb-4 mt-1 text-[14.5px] text-muted">Gérez la façon dont vous vous connectez et prouvez que c’est vous.</p>
      <List>
        <Row>
          <RowBody icon={MessageSquare} title="Code par SMS" text={user.phone ? `Envoyé au ${user.phone}` : 'Ajoutez un numéro dans votre profil'} />
          <Toggle label="Code par SMS" on={Boolean(user.phone) && channels.sms !== false} disabled={!user.phone} action={channelAction.bind(null, 'sms')} />
        </Row>
        <Row>
          <RowBody icon={MessageCircle} title="Code par WhatsApp" text="Bientôt disponible" />
          <Toggle label="Code par WhatsApp" on={false} disabled />
        </Row>
        <Row>
          <RowBody icon={Mail} title="Code par e-mail" text={user.email ? 'Utilisé si vous n’avez pas votre téléphone' : 'Ajoutez une adresse dans votre profil'} />
          <Toggle label="Code par e-mail" on={Boolean(user.email) && channels.email !== false} disabled={!user.email} action={channelAction.bind(null, 'email')} />
        </Row>
        <div className="px-5 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <RowBody icon={KeyRound} title="Double authentification" text={totpOn ? 'Activée : un code de votre application est demandé à la connexion.' : 'Ajoutez un code d’application d’authentification à la connexion'} />
            <Toggle label="Double authentification" on={totpOn} action={totpOn ? totpDisableAction : totpStartAction} />
          </div>
          {qr && secret && (
            <div className="mt-4 space-y-4 rounded-2xl bg-surface p-5">
              <p className="text-sm">Scannez ce code avec votre application d’authentification, puis saisissez le code à 6 chiffres qu’elle affiche.</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr} alt="Code à scanner pour la double authentification" width={200} height={200} className="rounded-lg bg-white" />
              <p className="break-all text-xs text-muted">Saisie manuelle : {secret}</p>
              <form action={totpConfirmAction} className="flex flex-wrap items-end gap-3">
                <div className="min-w-40 flex-1"><Field name="code" label="Code à 6 chiffres" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" required /></div>
                <Button size="lg">Activer</Button>
                <Button size="lg" variant="outline" formAction={totpCancelAction} formNoValidate>Annuler</Button>
              </form>
            </div>
          )}
        </div>
      </List>

      <h2 className="mt-11 text-xl font-semibold">Appareils connectés</h2>
      <p className="mb-4 mt-1 text-[14.5px] text-muted">Appareils où votre compte est ouvert.</p>
      <List>
        {sessions.map((s) => {
          const d = device(s.device);
          return (
            <Row key={s.id}>
              <RowBody icon={d.mobile ? Smartphone : Monitor} title={d.name} text={new Date(s.last_seen_at).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} />
              {s.id === user.sessionId && <span className="rounded-full bg-ok px-3 py-1 text-xs font-semibold text-ok-ink">Cet appareil</span>}
            </Row>
          );
        })}
      </List>
      <form action={closeAction} className="mt-4"><Button variant="outline">Se déconnecter de tous les appareils</Button></form>

      <h2 className="mt-11 text-xl font-semibold">Gestion du compte</h2>
      <p className="mb-4 mt-1 text-[14.5px] text-muted">Mettez en pause ou supprimez votre compte.</p>
      <List>
        <a href="/compte/donnees" className="flex min-h-16 items-center gap-4 px-5 py-4 hover:bg-tile sm:px-6"><RowBody title="Télécharger mes données" text="Recevez une copie des informations de votre compte." /><ChevronRight aria-hidden className="size-5 text-muted" /></a>
        <EditRow title="Désactiver le compte" text="Mettez votre compte en pause et déconnectez-vous partout jusqu’à votre prochaine connexion." description="Vous serez déconnecté de tous les appareils. Une nouvelle connexion réactive le compte.">
          <form action={deactivateAction}><Button size="lg" variant="outline" className="w-full">Désactiver mon compte</Button></form>
        </EditRow>
        <EditRow title="Supprimer le compte" text="Supprimez définitivement ce compte." description="Cette action est définitive. Elle est refusée tant qu’un produit a un solde ouvert.">
          <form action={deleteAction} className="space-y-4"><Field name="confirm" label="Pour confirmer, écrivez SUPPRIMER" autoComplete="off" required /><Button size="lg" variant="destructive" className="w-full">Supprimer mon compte</Button></form>
        </EditRow>
      </List>
    </>
  );
}
