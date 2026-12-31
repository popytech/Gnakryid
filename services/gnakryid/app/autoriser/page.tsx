import { Check, X } from 'lucide-react';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { UserAvatar } from '@/components/account/avatar';
import { Brand, LEGAL, Tile } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { grantApp } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { product } from '@/lib/products';

async function accept(app: string) {
  'use server';
  const user = await requireUser(`/autoriser?app=${app}`);
  await grantApp(user.id, app);
  redirect(product(app)!.url!);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ app?: string }> }) {
  const app = product((await searchParams).app ?? '');
  if (!app?.url) notFound();
  const user = await requireUser(`/autoriser?app=${app.id}`);
  const given = ['Votre nom et votre numéro de téléphone', 'Votre adresse e-mail', 'L’état de votre vérification d’identité'];
  const kept = ['Vos photos et les pièces que vous avez envoyées', 'Vos autres produits GNAKRY'];
  const title = 'text-[13px] font-bold uppercase tracking-wide text-heading';
  return (
    <div className="flex min-h-screen flex-col items-center bg-surface px-4 py-8">
      <Brand href="/compte" />
      <main className="my-auto w-full max-w-[520px] rounded-3xl border bg-card p-6 sm:p-10">
        <div className="flex items-center justify-center gap-4">
          <Tile code={app.code} className="size-15" />
          <span aria-hidden className="flex gap-1.5">{[0, 1, 2].map((i) => <span key={i} className="size-1.5 rounded-full bg-field" />)}</span>
          <UserAvatar user={user} className="size-15" />
        </div>
        <h1 className="title mt-6 text-center text-3xl leading-tight">{app.name} souhaite se connecter à votre compte</h1>
        <p className="mt-3 text-center text-sm">Connecté en tant que <strong className="break-all text-heading">{user.phone ?? user.email}</strong></p>
        <div className="mt-6 rounded-2xl bg-surface p-6">
          <p className={title}>{app.name} aura accès à</p>
          <ul className="mt-4 space-y-3.5 text-sm text-heading">{given.map((g) => <li key={g} className="flex items-center gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tint"><Check aria-hidden className="size-3.5 text-brand" /></span>{g}</li>)}</ul>
          <hr className="my-5" />
          <p className={title}>{app.name} n’aura pas accès à</p>
          <ul className="mt-4 space-y-3.5 text-sm">{kept.map((k) => <li key={k} className="flex items-center gap-3"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-no"><X aria-hidden className="size-3.5 text-no-ink" /></span>{k}</li>)}</ul>
        </div>
        <form action={accept.bind(null, app.id)} className="mt-7 flex flex-col-reverse gap-3 sm:flex-row">
          <Button size="lg" variant="outline" className="sm:flex-1" asChild><Link href="/compte">Annuler</Link></Button>
          <Button size="lg" className="sm:flex-[2]">Continuer avec GNAKRY ID</Button>
        </form>
        <p className="mt-5 text-center text-xs leading-relaxed text-muted">Vous pouvez retirer cet accès à tout moment depuis <Link href="/compte/applications" className="text-brand">votre compte</Link>.</p>
      </main>
      <p className="pt-6 text-center text-xs text-muted">© {new Date().getFullYear()} GNAKRY GROUP · <a href={LEGAL.terms}>Conditions</a> · <a href={LEGAL.privacy}>Confidentialité</a></p>
    </div>
  );
}
