import { ScanFace } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function VerifyBanner({ text, refused }: { text?: string; refused?: string | null }) {
  return (
    <div className="flex overflow-hidden rounded-[22px] border bg-card">
      <div className="min-w-0 flex-1 p-7 sm:px-8">
        <p className="text-xl font-semibold text-heading">{refused ? 'Reprenez votre vérification' : 'Vérifiez votre identité'}</p>
        <p className="mb-5 mt-2.5 text-[14.5px] leading-relaxed text-muted">{refused || text || 'Utilisez GnakryPay, GNAKRYCARD et vos autres produits sans refaire la vérification. Une pièce d’identité et une photo suffisent.'}</p>
        <Button asChild><a href="/verification">Vérifier mon identité</a></Button>
      </div>
      <div aria-hidden className="hidden w-[250px] shrink-0 items-center justify-center bg-surface sm:flex"><ScanFace className="size-20 text-brand" strokeWidth={1.2} /></div>
    </div>
  );
}
