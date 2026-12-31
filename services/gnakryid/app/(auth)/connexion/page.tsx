import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { AuthShell } from '@/components/auth-shell';
import { LEGAL } from '@/components/brand';
import { LoginForm } from './LoginForm';

export default async function Page({ searchParams }: { searchParams: Promise<{ creation?: string; mode?: string; next?: string; mfa?: string; error?: string }> }) {
  const p = await searchParams;
  // Sans demande de connexion en cours, on en ouvre une.
  if (!(await cookies()).get('_interaction')) {
    const q = new URLSearchParams({ next: p.next ?? '/compte', ...(p.mfa ? { mfa: '1' } : {}) });
    redirect(`/auth/login?${q}`);
  }
  return (
    <AuthShell>
      <LoginForm creation={p.creation === '1'} mode={p.mode === 'email' ? 'email' : 'phone'} />
      <p className="mt-7 text-center text-xs leading-relaxed text-muted">En continuant, vous acceptez les <a className="text-brand underline-offset-2 hover:underline" href={LEGAL.terms}>conditions d’utilisation</a> et la <a className="text-brand underline-offset-2 hover:underline" href={LEGAL.privacy}>politique de confidentialité</a> de GNAKRY GROUP.</p>
    </AuthShell>
  );
}
