import { redirect } from 'next/navigation';
import { Alert, Shell } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { acceptInvitation, Refus } from '@/lib/account';
import { requireUser } from '@/lib/auth';

export default async function Page({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { token } = await params;
  await requireUser(`/invitation/${token}`);
  async function accept() {
    'use server';
    const user = await requireUser(`/invitation/${token}`);
    let error = '';
    try {
      await acceptInvitation(user, token);
    } catch (e) {
      if (!(e instanceof Refus)) throw e;
      error = e.message;
    }
    redirect(error ? `/invitation/${token}?erreur=${encodeURIComponent(error)}` : '/compte?info=Invitation%20acceptée.');
  }
  const { erreur } = await searchParams;
  return (
    <Shell title="Invitation">
      {erreur && <Alert>{erreur}</Alert>}
      <form action={accept}><Button size="lg">Rejoindre l’entreprise</Button></form>
    </Shell>
  );
}
