/** Page publique : l'API de vérification d'identité et ses tarifs. */
import { Check } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { BlurFade } from '@/components/ui/blur-fade';
import { AnimatedSpan, Terminal } from '@/components/ui/terminal';
import { currentUser } from '@/lib/auth';
import { FREE_CHECKS, gnf, PLANS, PRICE } from '@/lib/plans';

export const metadata: Metadata = { title: 'API de vérification d’identité' };

const code: [string, string][] = [
  ['POST /v1/verifications', 'text-[#8FB0FF]'], ['Authorization: Bearer <votre clé API>', 'text-[#9AA7BD]'], [' ', ''],
  ['{', 'text-[#9AA7BD]'], ['  "type": "individu",', 'text-[#E3E9F5]'], ['  "telephone": "+224…",', 'text-[#E3E9F5]'],
  ['  "piece": "https://…/piece.jpg",', 'text-[#E3E9F5]'], ['  "photo": "https://…/visage-et-piece.jpg"', 'text-[#E3E9F5]'], ['}', 'text-[#9AA7BD]'],
  [' ', ''], ['// Réponse', 'text-[#9AA7BD]'], ['{ "statut": "verifie", "identite_correspond": true }', 'text-[#9FE3B5]'],
];
const steps = [
  ['Votre client envoie ses pièces', 'Une photo de sa pièce d’identité ou de son passeport, et une photo de son visage à côté de la pièce.'],
  ['L’IA contrôle le dossier', 'La pièce est lue, le visage est comparé, et le dossier est analysé sans intervention humaine.'],
  ['Vous recevez le résultat', 'Votre application reçoit la réponse tout de suite, et vous décidez d’ouvrir ou non le compte de votre client.'],
];
const h2 = 'title text-center text-3xl sm:text-[42px] leading-tight';

export default async function Page() {
  const user = await currentUser();
  const keyHref = user ? '/api/cle' : '/auth/login?next=/api/cle';
  const choose = (id: string) => (user ? `/api/cle?forfait=${id}` : `/auth/login?next=${encodeURIComponent(`/api/cle?forfait=${id}`)}`);
  return (
    <div className="min-h-screen bg-card">
      <header className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-6 sm:px-10">
        <Brand href="/api" />
        <nav aria-label="Principale" className="hidden items-center gap-8 text-sm text-heading lg:flex">
          {[['#produit', 'Produit'], ['#tarifs', 'Tarifs'], ['#docs', 'Documentation'], ['/compte', 'Mon compte']].map(([href, label]) => <Link key={href} href={href} className="inline-flex h-11 items-center">{label}</Link>)}
        </nav>
        <div className="flex gap-2.5">
          {!user && <Button variant="outline" className="hidden sm:inline-flex" asChild><Link href="/auth/login?next=/api/cle">Se connecter</Link></Button>}
          <Button asChild><Link href={keyHref}>Obtenir une clé API</Link></Button>
        </div>
      </header>

      <section id="produit" className="relative mx-auto grid max-w-[1200px] items-center gap-12 px-4 pt-10 sm:px-10 sm:pt-16 lg:grid-cols-2">
        <div aria-hidden className="pointer-events-none absolute -top-10 right-0 size-[420px] rounded-full bg-brand/15 blur-[120px]" />
        <BlurFade>
          <p className="inline-flex h-8 items-center rounded-full bg-tint px-4 text-xs font-semibold text-brand">API de vérification d’identité</p>
          <h1 className="title mt-5 text-4xl leading-[1.05] sm:text-[58px]"><span className="text-brand">Vérifiez vos clients.</span><br />En quelques secondes.</h1>
          <p className="mt-6 max-w-[480px] text-[17px] leading-relaxed">Une seule API pour contrôler l’identité de vos clients, particuliers ou entreprises, par l’IA. Conçue en Guinée, pour les fintechs et les entreprises qui doivent connaître leurs clients.</p>
          <div className="mt-8 flex flex-col gap-3.5 sm:flex-row">
            <Button size="lg" asChild><Link href={keyHref}>Obtenir une clé API</Link></Button>
            <Button size="lg" variant="outline" asChild><a href="#docs">Lire la documentation</a></Button>
          </div>
          <p className="mt-4 text-[13px] text-muted">{FREE_CHECKS} vérifications offertes à l’inscription. Sans carte bancaire.</p>
        </BlurFade>
        <div id="docs" className="relative min-w-0">
          <Terminal className="max-h-none w-full max-w-none rounded-[20px] border-0 bg-[#0E1A2B] shadow-2xl shadow-brand/20">
            {code.map(([line, color], i) => <AnimatedSpan key={i} className={`whitespace-pre-wrap break-all text-[13px] ${color}`}>{line}</AnimatedSpan>)}
          </Terminal>
          <p className="mt-3 text-[13px] leading-relaxed text-muted">Entreprise : « type » vaut « entreprise », avec le champ « rccm ». Verso de la carte : « piece_verso ». Les images sont des adresses HTTPS ou du base64. Statuts possibles : verifie, refuse, en_cours.</p>
        </div>
      </section>

      <section className="mt-24 bg-surface py-20">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-10">
          <h2 className={h2}>Comment ça marche</h2>
          <ol className="mt-11 grid gap-6 md:grid-cols-3">
            {steps.map(([title, text], i) => (
              <li key={title} className="rounded-[20px] bg-card p-7">
                <span className="flex size-10 items-center justify-center rounded-full bg-brand font-bold text-white">{i + 1}</span>
                <h3 className="title mt-4 text-[22px]">{title}</h3><p className="mt-2.5 text-sm leading-relaxed">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="tarifs" className="mx-auto max-w-[1200px] px-4 pt-24 sm:px-10">
        <h2 className={h2}>Des tarifs simples</h2>
        <p className="mx-auto mt-3.5 max-w-[560px] text-center leading-relaxed">Payez à la vérification, ou prenez un forfait mensuel si vous vérifiez beaucoup de clients.</p>
        <div className="mt-11 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PLANS.map((p) => {
            const popular = 'popular' in p;
            return (
              <div key={p.id} className={`flex flex-col rounded-[20px] bg-card p-7 ${popular ? 'border-2 border-brand shadow-xl shadow-brand/15' : 'border'}`}>
                <span className={`h-6 self-start text-[11px] font-semibold ${popular ? 'flex items-center rounded-full bg-brand px-3 text-white' : ''}`}>{popular && 'Le plus choisi'}</span>
                <h3 className="title mt-3.5 text-[22px]">{p.name}</h3>
                <p className="title mt-3.5 whitespace-nowrap text-[25px]">{gnf(p.price)}</p><p className="mt-1 text-[13px] text-muted">par mois</p>
                <p className="mt-4 text-sm font-semibold text-brand">{gnf(p.checks).replace(' GNF', '')} vérifications</p>
                <ul className="mb-6 mt-4 space-y-3">{p.perks.map((perk) => <li key={perk} className="flex items-center gap-2.5 text-sm text-heading"><Check aria-hidden className="size-4 shrink-0 text-brand" />{perk}</li>)}</ul>
                <Button variant={popular ? 'default' : 'outline'} className="mt-auto w-full" asChild><Link href={choose(p.id)}>Choisir ce forfait</Link></Button>
              </div>
            );
          })}
        </div>
        <div className="mt-5 grid gap-5 md:grid-cols-2">
          {[['Sans forfait', 'Par vérification d’une personne', PRICE.individu], ['Vérification d’entreprise', 'Par dossier d’entreprise', PRICE.entreprise]].map(([title, text, price]) => (
            <div key={title as string} className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border p-7">
              <div><h3 className="title text-xl">{title}</h3><p className="mt-1 text-sm text-muted">{text}</p></div>
              <p className="title text-[28px]">{gnf(price as number)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-[1200px] px-4 py-24 sm:px-10">
        <div className="relative overflow-hidden rounded-[28px] bg-night px-6 py-14 text-center">
          <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-56 w-[520px] -translate-x-1/2 rounded-full bg-brand/50 blur-[90px]" />
          <h2 className="title relative text-3xl text-white! sm:text-4xl">Commencez avec {FREE_CHECKS} vérifications offertes.</h2>
          <Button size="lg" className="relative mt-7" asChild><Link href={keyHref}>Obtenir une clé API</Link></Button>
        </div>
      </section>
      <footer className="border-t">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm sm:px-10">
          <Brand href="/api" />
          <p className="text-muted">GNAKRY GROUP</p>
        </div>
      </footer>
    </div>
  );
}
