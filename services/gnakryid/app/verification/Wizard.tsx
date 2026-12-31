'use client';
import { Camera, Check, CircleCheck, CircleX, Clock, IdCard, ScanFace, Upload } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useRef, useState, useTransition } from 'react';
import { Alert } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { IDENTITY_CONSENT } from '@/lib/labels';
import { submitIdentity } from './actions';

type Result = { status: 'verified' | 'refused' | 'error' | 'processing'; reason: string | null };
const card = 'rounded-[20px] border bg-card p-6 sm:p-9';
const STEPS = ['Pièce d’identité', 'Photo avec la pièce', 'Résultat'];

function Steps({ step }: { step: number }) {
  return (
    <ol aria-label="Étapes de la vérification" className="mb-9 flex items-center justify-center gap-2 sm:gap-3.5">
      {STEPS.map((label, i) => (
        <li key={label} aria-current={i === step ? 'step' : undefined} className="flex items-center gap-2 sm:gap-3.5">
          {i > 0 && <span aria-hidden className={`h-0.5 w-6 sm:w-14 ${i <= step ? 'bg-brand' : 'bg-line'}`} />}
          <span className={`flex items-center gap-2.5 text-sm ${i === step ? 'font-semibold text-heading' : i < step ? 'font-medium text-heading' : 'text-muted'}`}>
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-bold ${i < step ? 'bg-brand text-white' : i === step ? 'bg-night text-white' : 'border border-input bg-card'}`}>
              {i < step ? <Check aria-hidden className="size-4" /> : i + 1}</span>
            <span className={i === step ? '' : 'sr-only sm:not-sr-only'}>{label}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

function usePreview(file: File | null) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!file) return setUrl(null);
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

function Drop({ label, file, onFile }: { label: string; file: File | null; onFile: (f: File | null) => void }) {
  const url = usePreview(file);
  return (
    <label className="flex min-h-48 cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-2xl border-[1.5px] border-dashed border-brand bg-tint/40 p-4 text-center focus-within:ring-2 focus-within:ring-brand">
      {url
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={url} alt={`Aperçu : ${label}`} className="max-h-44 rounded-lg object-contain" />
        : <Upload aria-hidden className="size-8 text-brand" />}
      <span className="text-[15px] font-semibold text-heading">{label}</span>
      <span className="text-[13px] text-muted">{file ? 'Toucher pour changer' : 'Prendre en photo ou choisir un fichier'}</span>
      <input type="file" accept="image/jpeg,image/png" className="sr-only" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

export function Wizard({ done }: { done: Result | null }) {
  const [step, setStep] = useState(done ? 2 : 0);
  const [passport, setPassport] = useState(false);
  const [front, setFront] = useState<File | null>(null);
  const [back, setBack] = useState<File | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [live, setLive] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Result | null>(done);
  const [busy, start] = useTransition();
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const camera = useRef('');
  const preview = usePreview(photo);

  const stop = () => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; setLive(false); };
  useEffect(() => stop, []);

  async function open() {
    setError('');
    setPhoto(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 } } });
      stream.current = s;
      camera.current = s.getVideoTracks()[0]?.label ?? '';
      setLive(true);
      requestAnimationFrame(() => { if (video.current) { video.current.srcObject = s; video.current.play().catch(() => undefined); } });
    } catch {
      setError('Caméra indisponible : autorisez-la, ou envoyez une photo depuis votre appareil.');
    }
  }
  function capture() {
    const v = video.current;
    if (!v?.videoWidth) return;
    const c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => { if (b) setPhoto(new File([b], 'photo.jpg', { type: 'image/jpeg' })); stop(); }, 'image/jpeg', 0.92);
  }
  const send = () => start(async () => {
    setError('');
    const form = new FormData();
    form.set('front', front!);
    if (!passport && back) form.set('back', back);
    form.set('photo', photo!);
    form.set('camera', camera.current);
    form.set('consent', agreed ? 'on' : '');
    const r = await submitIdentity(form).catch(() => ({ status: 'invalid' as const, reason: 'Envoi impossible. Vérifiez votre connexion et la taille des images.' }));
    if (r.status === 'invalid') return setError(r.reason ?? '');
    setResult({ status: r.status, reason: r.reason });
    setStep(2);
  });
  const restart = () => { setResult(null); setFront(null); setBack(null); setPhoto(null); setAgreed(false); setStep(0); };

  if (step === 2 && result) {
    const view = {
      verified: { icon: CircleCheck, color: 'text-ok-ink', title: 'Identité vérifiée', text: 'Vos produits GNAKRY en sont informés. Vous n’avez rien à refaire.' },
      refused: { icon: CircleX, color: 'text-no-ink', title: 'Vérification refusée', text: result.reason ?? '' },
      processing: { icon: Clock, color: 'text-wait-ink', title: 'Analyse en cours', text: 'Le résultat arrive par SMS ou par e-mail.' },
      error: { icon: Clock, color: 'text-wait-ink', title: 'Service indisponible', text: result.reason ?? '' },
    }[result.status];
    const Icon = view.icon;
    return (
      <>
        <Steps step={2} />
        <div role="status" className={`${card} mx-auto max-w-xl text-center`}>
          <Icon aria-hidden className={`mx-auto size-16 ${view.color}`} strokeWidth={1.4} />
          <h1 className="title mt-5 text-3xl">{view.title}</h1>
          <p className="mt-3 text-sm leading-relaxed">{view.text}</p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {(result.status === 'refused' || result.status === 'error') && <Button size="lg" variant="outline" onClick={restart}>Recommencer</Button>}
            <Button size="lg" asChild><Link href="/compte/identite">Revenir à mon compte</Link></Button>
          </div>
        </div>
      </>
    );
  }

  const tips = step === 0
    ? ['Utilisez une pièce en cours de validité.', 'Posez-la à plat, les quatre coins visibles.', 'Évitez les reflets sur la pièce.', 'Le texte doit rester lisible.']
    : ['Choisissez un endroit bien éclairé, sans contre-jour.', 'Retirez lunettes de soleil, casquette et masque.', 'Gardez les quatre coins de la pièce dans la photo.', 'Évitez les reflets sur la pièce.'];
  return (
    <>
      <Steps step={step} />
      <div className="grid items-start gap-7 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className={card}>
          {step === 0 ? (
            <>
              <h1 className="title text-[28px] leading-tight">Envoyez votre pièce</h1>
              <p className="mb-6 mt-2.5 text-sm leading-relaxed">Carte d’identité (recto et verso) ou passeport (page photo). JPG ou PNG, 10 Mo maximum.</p>
              <RadioGroup value={passport ? 'passport' : 'card'} onValueChange={(v) => setPassport(v === 'passport')} className="mb-5 flex flex-wrap gap-3" aria-label="Type de pièce">
                {([['card', 'Carte d’identité'], ['passport', 'Passeport']] as const).map(([v, label]) => (
                  <label key={v} className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border px-4 text-sm font-medium text-heading"><RadioGroupItem value={v} />{label}</label>
                ))}
              </RadioGroup>
              <div className={`grid gap-4 ${passport ? '' : 'sm:grid-cols-2'}`}>
                <Drop label={passport ? 'Page photo' : 'Recto'} file={front} onFile={setFront} />
                {!passport && <Drop label="Verso" file={back} onFile={setBack} />}
              </div>
              <label className="mt-6 flex cursor-pointer gap-3 text-[13px] leading-relaxed">
                <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} className="mt-1 size-5 shrink-0 accent-[#165dff]" />{IDENTITY_CONSENT.text}
              </label>
              <Button size="lg" className="mt-6 w-full" disabled={!front || (!passport && !back) || !agreed} onClick={() => setStep(1)}>Continuer</Button>
            </>
          ) : (
            <>
              <h1 className="title text-[28px] leading-tight">Prenez une photo avec votre pièce</h1>
              <p className="mb-6 mt-2.5 text-sm leading-relaxed">Placez-vous face à l’appareil, votre pièce d’identité ou votre passeport à côté du visage. Le texte de la pièce doit rester lisible.</p>
              <div className="flex min-h-[300px] items-center justify-center overflow-hidden rounded-2xl border-[1.5px] border-dashed border-brand bg-tint/40">
                {live ? <video ref={video} muted playsInline aria-label="Aperçu de la caméra" className="max-h-[460px] w-full -scale-x-100 object-contain" />
                  : preview
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={preview} alt="Aperçu de votre photo" className="max-h-[460px] w-full object-contain" />
                    : <div className="p-6 text-center"><ScanFace aria-hidden className="mx-auto size-14 text-brand" strokeWidth={1.2} />
                      <p className="mt-3 text-[15px] font-semibold text-heading">Votre visage et votre pièce, dans la même photo</p><p className="mt-1 text-[13px] text-muted">Tenez la pièce à côté de votre visage.</p></div>}
              </div>
              {!photo && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  <Button size="lg" className="sm:flex-1" onClick={live ? capture : open}><Camera aria-hidden className="size-4" />{live ? 'Prendre la photo' : 'Ouvrir la caméra'}</Button>
                  <Button size="lg" variant="outline" className="sm:flex-1" asChild>
                    <label className="cursor-pointer focus-within:ring-2"><Upload aria-hidden className="size-4" />Envoyer un fichier
                      <input type="file" accept="image/jpeg,image/png" capture="user" className="sr-only" onChange={(e) => { stop(); camera.current = ''; setPhoto(e.target.files?.[0] ?? null); }} /></label>
                  </Button>
                </div>
              )}
              {error && <div className="mt-4"><Alert>{error}</Alert></div>}
              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row">
                <Button size="lg" variant="outline" className="sm:flex-1" disabled={busy} onClick={() => (photo ? open() : (stop(), setStep(0)))}>
                  {photo ? 'Reprendre la photo' : <><IdCard aria-hidden className="size-4" />Revoir la pièce</>}</Button>
                <Button size="lg" className="sm:flex-[2]" disabled={!photo || busy} onClick={send}>{busy ? 'Analyse en cours…' : 'Envoyer pour vérification'}</Button>
              </div>
            </>
          )}
        </div>
        <div className="space-y-6">
          <div className={card.replace('sm:p-9', 'sm:p-7')}>
            <h2 className="title text-[22px]">Pour une photo réussie</h2>
            <ul className="mt-5 space-y-4">{tips.map((t) => <li key={t} className="flex gap-3 text-sm text-heading"><span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-tint"><Check aria-hidden className="size-3.5 text-brand" /></span>{t}</li>)}</ul>
          </div>
          <div className="rounded-[20px] bg-night p-7">
            <p className="font-display text-xl font-bold text-white">Vérification par l’IA</p>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#C8D1E0]">Votre dossier est analysé automatiquement. Le résultat arrive par SMS, sans attendre qu’une personne le traite.</p>
          </div>
        </div>
      </div>
    </>
  );
}
