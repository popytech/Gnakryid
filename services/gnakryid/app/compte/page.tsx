import { Camera } from 'lucide-react';
import Link from 'next/link';
import { AppGrid } from '@/components/account/apps';
import { UserAvatar } from '@/components/account/avatar';
import { Messages } from '@/components/account/row';
import { VerifyBanner } from '@/components/account/verify-banner';
import { Status } from '@/components/brand';
import { connectedApps } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { identityOf } from '@/lib/identity';
import { PRODUCTS } from '@/lib/products';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string }> }) {
  const user = await requireUser();
  const { erreur, info } = await searchParams;
  const [identity, linked] = await Promise.all([identityOf(user.id), connectedApps(user.id)]);
  const mine = PRODUCTS.filter((p) => linked.includes(p.id));
  const others = PRODUCTS.filter((p) => !linked.includes(p.id));
  return (
    <>
      <Messages erreur={erreur === 'acces' ? 'Cet espace ne vous est pas ouvert.' : erreur} info={info} />
      <div className="flex flex-col items-center text-center">
        <div className="relative size-28">
          <UserAvatar user={user} className="size-28 text-2xl" />
          <Link href="/compte/profil" aria-label="Modifier la photo" className="absolute -bottom-1 -right-1 flex size-11 items-center justify-center rounded-full border bg-card text-heading"><Camera aria-hidden className="size-4" /></Link>
        </div>
        <h1 className="title mt-3.5 break-all text-3xl font-semibold">{user.name ?? 'Votre compte'}</h1>
        <p className="mt-0.5 break-all text-[15px] text-muted">{user.phone ?? user.email}</p>
        {identity.state === 'verified' && <p className="mt-3"><Status state="verified" /></p>}
      </div>
      {identity.state !== 'verified' && (
        <div className="mt-9"><VerifyBanner refused={identity.state === 'refused' ? identity.row?.reason : null} /></div>
      )}
      <h2 className="mt-11 text-xl font-semibold">Vos applications</h2>
      <p className="mb-4 mt-1 text-[14.5px] text-muted">{mine.length ? 'Ouvrez vos applications sans vous reconnecter.' : 'Vous n’avez pas encore d’application : choisissez-en une ci-dessous.'}</p>
      <AppGrid apps={mine} linked />
      {others.length > 0 && (
        <>
          <div className="mt-11 flex items-baseline justify-between gap-4">
            <h2 className="text-xl font-semibold">Disponibles pour vous</h2>
            <Link href="/compte/applications?onglet=decouvrir" className="inline-flex min-h-11 items-center text-sm font-medium text-brand">Tout voir →</Link>
          </div>
          <p className="mb-4 text-[14.5px] text-muted">Commencez à utiliser ces applications avec votre compte actuel.</p>
          <AppGrid apps={others.slice(0, 3)} linked={false} />
        </>
      )}
    </>
  );
}
