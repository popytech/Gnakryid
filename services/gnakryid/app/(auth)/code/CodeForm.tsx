'use client';
import { REGEXP_ONLY_DIGITS } from 'input-otp';
import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Alert } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { ApiProblem, forgetPending, readPending, sendCode, verifyCode, verifyTotp, type Pending } from '@/lib/experience';

export function CodeForm() {
  const router = useRouter();
  const [pending, setPending] = useState<Pending | null>(null);
  const [code, setCode] = useState('');
  const [totp, setTotp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [left, setLeft] = useState(60);

  useEffect(() => {
    const p = readPending();
    if (p) setPending(p); else router.replace('/connexion');
  }, [router]);
  useEffect(() => {
    if (!pending) return;
    const tick = () => setLeft(Math.max(0, 60 - Math.floor((Date.now() - pending.sentAt) / 1000)));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [pending]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      const problem = e as ApiProblem;
      if (problem.code === 'session.not_found') return window.location.assign('/auth/login');
      setError(/code_mismatch|invalid_verification_code|totp/i.test(problem.code) ? 'Code incorrect.' : /expired/.test(problem.code) ? 'Ce code a expiré : demandez-en un nouveau.' : problem.message);
      setCode('');
      setBusy(false);
    }
  }
  const validate = (value: string) => run(async () => {
    const result = totp ? await verifyTotp(value) : await verifyCode(pending!, value);
    if (result === 'totp') { setTotp(true); setCode(''); setBusy(false); return; }
    forgetPending();
    window.location.assign(result);
  });

  if (!pending) return null;
  const { type, value } = pending.identifier;
  const shown = type === 'phone' ? `+${value.slice(0, 3)} ${value.slice(3, 4)}XX XX XX ${value.slice(-2)}` : value;
  const channels = [
    { id: 'phone', label: 'SMS', href: '/connexion?mode=phone' },
    { id: 'whatsapp', label: 'WhatsApp', href: null },
    { id: 'email', label: 'E-mail', href: '/connexion?mode=email' },
  ];
  return (
    <>
      <Link href={`/connexion?mode=${type}`} className="mb-5 inline-flex min-h-11 items-center gap-2 text-sm"><ArrowLeft aria-hidden className="size-4" />Modifier {type === 'phone' ? 'mon numéro' : 'mon adresse'}</Link>
      <h1 className="title text-[40px] leading-[1.1]">{totp ? 'Double authentification' : 'Entrez votre code'}</h1>
      <p className="mt-3 text-[15px] leading-relaxed">{totp
        ? 'Saisissez le code à 6 chiffres affiché par votre application d’authentification.'
        : <>Nous avons envoyé un code à 6 chiffres au <strong className={`text-heading ${type === 'phone' ? 'whitespace-nowrap' : 'break-all'}`}>{shown}</strong>.</>}</p>
      <form onSubmit={(e) => { e.preventDefault(); if (code.length === 6) validate(code); }}>
        <InputOTP maxLength={6} pattern={REGEXP_ONLY_DIGITS} value={code} onChange={setCode} onComplete={validate} disabled={busy} autoFocus
          aria-label="Code à 6 chiffres" autoComplete="one-time-code" inputMode="numeric" containerClassName="mt-7 w-full">
          <InputOTPGroup className="w-full justify-between gap-1.5 sm:gap-2.5">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <InputOTPSlot key={i} index={i} className="h-[72px] w-full max-w-[62px] rounded-[10px] border text-[28px] font-semibold text-heading first:rounded-[10px] last:rounded-[10px]" />
            ))}
          </InputOTPGroup>
        </InputOTP>
        {error && <div className="mt-4"><Alert>{error}</Alert></div>}
        <Button size="lg" className="mt-6 w-full" disabled={busy || code.length < 6}>{busy ? 'Vérification…' : 'Valider'}</Button>
      </form>
      {!totp && (
        <>
          <p className="mt-7 text-[13px] text-muted">Recevoir le code par</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {channels.map((c) => c.id === type
              ? <span key={c.id} aria-current="true" className="inline-flex h-11 items-center rounded-full bg-night px-4 text-[13px] font-medium text-white">{c.label}</span>
              : c.href
                ? <Link key={c.id} href={c.href} className="inline-flex h-11 items-center rounded-full bg-surface px-4 text-[13px] font-medium text-heading">{c.label}</Link>
                : <span key={c.id} aria-disabled="true" className="inline-flex h-11 items-center rounded-full bg-surface px-4 text-[13px] font-medium text-muted">{c.label} · bientôt</span>)}
          </div>
          <p className="mt-6 text-[13px]">Vous n’avez rien reçu ?{' '}
            <button type="button" disabled={left > 0 || busy} onClick={() => run(async () => { setPending(await sendCode(pending.identifier)); setBusy(false); })}
              className="min-h-11 cursor-pointer font-semibold text-brand disabled:cursor-default disabled:text-muted">Renvoyer le code</button>
            {left > 0 && ` dans 00:${String(left).padStart(2, '0')}.`}
          </p>
        </>
      )}
    </>
  );
}
