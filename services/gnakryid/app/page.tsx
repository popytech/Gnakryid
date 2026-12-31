import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/auth';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const { erreur } = await searchParams;
  redirect((await currentUser()) ? '/compte' : erreur ? '/connexion?error=1' : '/connexion');
}
