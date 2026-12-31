import { Grip, LogOut } from 'lucide-react';
import Link from 'next/link';
import { UserAvatar } from '@/components/account/avatar';
import { AccountNav } from '@/components/account/nav';
import { Brand, LEGAL } from '@/components/brand';
import { requireUser } from '@/lib/auth';

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="flex h-[72px] items-center justify-between px-4 sm:px-7">
        <Brand href="/compte" />
        <div className="flex items-center gap-2 sm:gap-3">
          <Link href="/compte/applications" aria-label="Mes applications" className="flex size-12 items-center justify-center rounded-full bg-round text-heading"><Grip aria-hidden className="size-5" /></Link>
          <form action="/deconnexion" method="post"><button aria-label="Se déconnecter" className="flex size-12 cursor-pointer items-center justify-center rounded-full bg-round text-heading"><LogOut aria-hidden className="size-5" /></button></form>
          <Link href="/compte/profil" aria-label="Mon profil" className="rounded-full"><UserAvatar user={user} className="size-12" /></Link>
        </div>
      </header>
      <div className="mx-2 mb-2 flex flex-1 flex-col overflow-hidden rounded-[28px] bg-card sm:mx-5 sm:mb-5 lg:flex-row">
        <aside className="flex shrink-0 flex-col px-4 pt-6 lg:w-[320px] lg:px-7 lg:pb-7 lg:pt-10 xl:w-[380px] xl:px-11">
          <div className="hidden lg:block">
            <p className="title text-4xl font-semibold leading-tight">Bonjour{user.name ? `, ${user.name.split(' ')[0]}` : ''}</p>
            <p className="mt-3.5 text-muted">Gérez votre compte</p>
            <p className="mb-8 mt-1 font-medium text-brand">GNAKRY ID</p>
          </div>
          <AccountNav />
          <div className="mt-auto hidden flex-col gap-2.5 pt-8 text-[13px] text-muted lg:flex">
            <Link href="/api" className="font-semibold text-brand">API pour les entreprises</Link>
            <a href={LEGAL.privacy}>Politique de confidentialité</a>
            <div className="flex gap-5"><a href="https://www.gnakry.africa">À propos</a><a href={LEGAL.help}>Centre d’aide</a></div>
          </div>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-7 sm:px-8 lg:py-11 xl:px-10"><div className="max-w-[760px]">{children}</div></main>
      </div>
    </div>
  );
}
