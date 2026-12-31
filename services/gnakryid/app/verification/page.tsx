import Link from 'next/link';
import { Brand } from '@/components/brand';
import { requireUser } from '@/lib/auth';
import { identityOf } from '@/lib/identity';
import { Wizard } from './Wizard';

export default async function Page() {
  const user = await requireUser('/verification');
  const { state, row } = await identityOf(user.id);
  return (
    <div className="min-h-screen bg-page">
      <header className="flex h-20 items-center justify-between border-b bg-card px-4 sm:px-12">
        <Brand href="/compte" />
        <Link href="/compte/identite" className="inline-flex h-11 items-center rounded-lg border border-input px-4 text-sm font-medium text-heading">Quitter</Link>
      </header>
      <main className="mx-auto max-w-[1100px] px-4 py-8 sm:px-10 sm:py-11">
        <Wizard done={state === 'verified' || state === 'processing' ? { status: state, reason: row?.reason ?? null } : null} />
      </main>
    </div>
  );
}
