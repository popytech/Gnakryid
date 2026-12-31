import { ArrowUpRight, Eye } from 'lucide-react';
import { AppGrid } from '@/components/account/apps';
import { Heading, List, Messages } from '@/components/account/row';
import { Tile } from '@/components/brand';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { connectedApps } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { PRODUCTS } from '@/lib/products';
import { revokeAction } from '../actions';

const round = 'flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border text-heading hover:bg-surface';
const tab = 'h-11! flex-none cursor-pointer rounded-none px-1 text-[15px]';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string; onglet?: string }> }) {
  const user = await requireUser('/compte/applications');
  const { erreur, info, onglet } = await searchParams;
  const linked = await connectedApps(user.id);
  const mine = PRODUCTS.filter((p) => linked.includes(p.id));
  const others = PRODUCTS.filter((p) => !linked.includes(p.id));
  return (
    <>
      <Heading title="Applications" text="Ouvrez vos applications ou démarrez-en une nouvelle avec le même compte." />
      <Messages erreur={erreur} info={info} />
      <Tabs defaultValue={onglet === 'decouvrir' ? 'discover' : 'mine'}>
        <TabsList variant="line" className="h-auto! gap-7">
          <TabsTrigger value="mine" className={tab}>Apps connectées ({mine.length})</TabsTrigger>
          <TabsTrigger value="discover" className={tab}>Découvrir ({others.length})</TabsTrigger>
        </TabsList>
        <TabsContent value="mine" className="pt-4">
          <p className="mb-4 text-sm text-muted">Ces applications peuvent utiliser votre compte GNAKRY ID.</p>
          {!mine.length && <p className="rounded-[20px] border p-6 text-sm">Aucune application connectée pour le moment.</p>}
          {mine.length > 0 && (
            <List>
              {mine.map((p) => (
                <div key={p.id} className="flex items-center gap-3 px-4 py-4 sm:gap-4 sm:px-6">
                  <Tile code={p.code} />
                  <div className="min-w-0 flex-1"><p className="font-semibold text-heading">{p.name}</p><p className="text-sm text-muted">{p.about}</p></div>
                  <Dialog>
                    <DialogTrigger aria-label={`Voir les accès de ${p.name}`} className={round}><Eye aria-hidden className="size-4" /></DialogTrigger>
                    <DialogContent className="rounded-[20px] bg-card">
                      <DialogHeader><DialogTitle className="title text-2xl">Accès de {p.name}</DialogTitle>
                        <DialogDescription>{p.name} reçoit votre nom, votre numéro de téléphone, votre adresse e-mail et l’état de votre vérification. Vos photos et vos pièces ne sont jamais partagées.</DialogDescription></DialogHeader>
                      <form action={revokeAction.bind(null, p.id)}><Button size="lg" variant="destructive" className="w-full">Retirer l’accès</Button></form>
                    </DialogContent>
                  </Dialog>
                  {p.url && <a href={p.url} aria-label={`Ouvrir ${p.name}`} className={round}><ArrowUpRight aria-hidden className="size-4" /></a>}
                </div>
              ))}
            </List>
          )}
        </TabsContent>
        <TabsContent value="discover" className="pt-4"><AppGrid apps={others} linked={false} /></TabsContent>
      </Tabs>
    </>
  );
}
