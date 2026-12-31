import { Tile } from '@/components/brand';
import type { PRODUCTS } from '@/lib/products';

type Product = (typeof PRODUCTS)[number];
export function AppGrid({ apps, linked }: { apps: Product[]; linked: boolean }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {apps.map((p) => {
        const body = (
          <>
            <Tile code={p.code} />
            <span className="mt-5 block font-semibold text-heading">{p.name}</span>
            <span className="mt-1 block min-h-10 text-[13.5px] leading-normal text-muted">{p.about}</span>
            <span className="mt-3.5 block text-[13px] font-semibold text-heading">{!p.url ? 'Bientôt disponible' : linked ? 'Se connecter →' : 'Commencer →'}</span>
          </>
        );
        const style = 'block rounded-[20px] border bg-tile p-6';
        return p.url
          ? <a key={p.id} href={linked ? p.url : `/autoriser?app=${p.id}`} className={`${style} hover:border-brand`}>{body}</a>
          : <div key={p.id} className={style}>{body}</div>;
      })}
    </div>
  );
}
