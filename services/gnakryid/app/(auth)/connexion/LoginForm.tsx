'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Alert } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ApiProblem, sendCode } from '@/lib/experience';

/** « 6XX XX XX XX » est un numéro guinéen ; les autres pays gardent leur indicatif. */
function phone(raw: string) {
  const v = raw.replace(/[^\d+]/g, '').replace(/^00/, '+');
  const full = v.startsWith('+') ? v : v.startsWith('224') && v.length === 12 ? `+${v}` : `+224${v}`;
  return /^\+\d{8,15}$/.test(full) && (!full.startsWith('+224') || full.length === 13) ? full.slice(1) : null;
}

export function LoginForm({ creation, mode }: { creation: boolean; mode: 'phone' | 'email' }) {
  const router = useRouter();
  const [type, setType] = useState<'phone' | 'email'>(mode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(form: FormData) {
    const raw = String(form.get('value') ?? '').trim();
    const value = type === 'phone' ? phone(raw) : /^\S+@\S+\.\S+$/.test(raw) ? raw.toLowerCase() : null;
    if (!value) return setError(type === 'phone' ? 'Entrez un numéro valide, par exemple 6XX XX XX XX.' : 'Entrez une adresse e-mail valide.');
    setBusy(true);
    setError('');
    try {
      await sendCode({ type, value });
      router.push('/code');
    } catch (e) {
      const problem = e as ApiProblem;
      // Demande de connexion expirée : on repart proprement.
      if (problem.code === 'session.not_found' || problem.status === 404) return window.location.assign('/auth/login');
      setError(problem.message);
      setBusy(false);
    }
  }

  const fields = {
    phone: { label: 'Numéro de téléphone', type: 'tel', placeholder: '6XX XX XX XX', hint: 'Nous vous envoyons un code à 6 chiffres.', complete: 'tel' },
    email: { label: 'Adresse e-mail', type: 'email', placeholder: 'vous@exemple.com', hint: 'Nous vous envoyons un code à 6 chiffres.', complete: 'email' },
  };
  return (
    <>
      <h1 className="title text-[40px] leading-[1.1]">{creation ? 'Créer un compte' : 'Connexion'}</h1>
      <p className="mb-7 mt-3 text-[15px] leading-relaxed">{creation
        ? 'Un numéro ou une adresse e-mail suffit. Pas de mot de passe à retenir.'
        : 'Entrez votre numéro pour recevoir un code de connexion. Pas de mot de passe à retenir.'}</p>
      <Tabs value={type} onValueChange={(v) => { setType(v as 'phone' | 'email'); setError(''); }}>
        <TabsList className="grid h-auto! w-full grid-cols-2 gap-1.5 rounded-[10px] bg-surface p-1.5">
          {([['phone', 'Téléphone'], ['email', 'E-mail']] as const).map(([value, label]) => (
            <TabsTrigger key={value} value={value} className="h-11! cursor-pointer rounded-[7px] text-sm data-[state=active]:bg-card data-[state=active]:font-semibold data-[state=active]:text-heading data-[state=active]:shadow-none">{label}</TabsTrigger>
          ))}
        </TabsList>
        {(['phone', 'email'] as const).map((value) => (
          <TabsContent key={value} value={value}>
            <form action={submit} className="mt-4" noValidate>
              <label htmlFor={value} className="mb-1.5 block text-[13px] font-semibold text-heading">{fields[value].label}</label>
              <Input id={value} name="value" type={fields[value].type} placeholder={fields[value].placeholder} autoComplete={fields[value].complete} required aria-describedby={`${value}-aide`} />
              <p id={`${value}-aide`} className="mt-1.5 text-xs text-muted">{fields[value].hint}</p>
              {error && <div className="mt-4"><Alert>{error}</Alert></div>}
              <Button size="lg" className="mt-6 w-full" disabled={busy}>{busy ? 'Envoi en cours…' : 'Recevoir mon code'}</Button>
            </form>
          </TabsContent>
        ))}
      </Tabs>
      <div className="my-6 flex items-center gap-3.5 text-xs text-muted"><span className="h-px flex-1 bg-line" />ou<span className="h-px flex-1 bg-line" /></div>
      <Button size="lg" variant="brand" className="w-full" asChild>
        <Link href={creation ? '/connexion' : '/connexion?creation=1'}>{creation ? 'J’ai déjà un compte' : 'Créer un compte GNAKRY ID'}</Link>
      </Button>
    </>
  );
}
