import { Check } from 'lucide-react';
import { Brand, LEGAL } from '@/components/brand';

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen bg-background">
      <aside className="hidden w-[560px] max-w-[40%] shrink-0 flex-col bg-night px-14 py-12 lg:flex">
        <Brand light />
        <div className="my-auto">
          <p className="font-display text-[52px] font-bold leading-[1.08] tracking-[-0.02em] text-white">Un seul compte.<br /><span className="text-sky">Tout GNAKRY.</span></p>
          <p className="mt-5 max-w-[400px] leading-relaxed text-[#C8D1E0]">Connectez-vous une fois, puis utilisez chaque produit sans vous réinscrire.</p>
          <ul className="mt-8 space-y-4">
            {['GnakryPay', 'GNAKRYSMS', 'WatShop', 'GNAKRYCARD'].map((p) => (
              <li key={p} className="flex items-center gap-3 text-[#E3E9F5]"><span className="flex size-7 items-center justify-center rounded-full bg-[#5C8DFF]/20"><Check aria-hidden className="size-4 text-sky" /></span>{p}</li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-[#9AA7BD]">© {new Date().getFullYear()} GNAKRY GROUP. Tous droits réservés.</p>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col px-5 py-6 sm:px-12">
        <div className="flex items-center justify-between gap-4">
          <div className="lg:invisible"><Brand /></div>
          <div className="flex gap-4 text-sm"><a className="inline-flex min-h-11 items-center" href={LEGAL.help}>Aide</a><span className="inline-flex min-h-11 items-center">FR · Français</span></div>
        </div>
        <main className="mx-auto my-auto w-full max-w-[440px] py-8">{children}</main>
        <p className="text-center text-xs text-muted"><a className="inline-block py-3" href={LEGAL.terms}>Conditions</a> · <a className="inline-block py-3" href={LEGAL.privacy}>Confidentialité</a></p>
      </div>
    </div>
  );
}
