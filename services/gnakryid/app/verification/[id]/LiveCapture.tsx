'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';

/** Photo prise en direct uniquement : aucun import depuis la galerie. */
export function LiveCapture({ action, gesture, label }: { action: (f: FormData) => Promise<void>; gesture: string; label: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const held = useRef<Blob | null>(null);
  const [step, setStep] = useState<'off' | 'held' | 'moved' | 'sending'>('off');
  const [error, setError] = useState('');

  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);

  async function start() {
    try {
      stream.current = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1440 } } });
      video.current!.srcObject = stream.current;
      await video.current!.play();
      setStep('held');
    } catch {
      setError('Caméra indisponible. Autorisez la caméra ou ouvrez cette page sur votre téléphone.');
    }
  }
  const snap = () => new Promise<Blob>((resolve) => {
    const v = video.current!, c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d')!.drawImage(v, 0, 0);
    c.toBlob((b) => resolve(b!), 'image/jpeg', 0.92);
  });
  async function capture() {
    if (step === 'held') { held.current = await snap(); setStep('moved'); return; }
    const form = new FormData();
    form.set('held', held.current!, 'held.jpg');
    form.set('moved', await snap(), 'moved.jpg');
    form.set('gesture', gesture);
    form.set('camera', stream.current!.getVideoTracks()[0].label);
    setStep('sending');
    await action(form);
  }

  return (
    <div className="space-y-3">
      <div className="relative overflow-hidden rounded-2xl bg-night" hidden={step === 'off'}>
        <video ref={video} playsInline muted className="w-full -scale-x-100" />
        <div className="pointer-events-none absolute left-[10%] top-[10%] h-[70%] w-[45%] rounded-[50%] border-2 border-white/80" />
        <div className="pointer-events-none absolute bottom-[12%] right-[6%] h-[34%] w-[34%] rounded-xl border-2 border-dashed border-white/80" />
      </div>
      <p aria-live="polite" className="text-sm font-medium">
        {step === 'held' && 'Votre visage dans l’ovale, la carte (côté photo) dans le cadre, près de la caméra. Regardez droit devant.'}
        {step === 'moved' && `${label}, en gardant la carte visible, puis prenez la seconde photo.`}
        {step === 'sending' && 'Envoi…'}
      </p>
      {error && <p className="text-sm text-red-600">{error}</p>}
      {step === 'off' ? <Button type="button" onClick={start}>Ouvrir la caméra</Button>
        : <Button type="button" onClick={capture} disabled={step === 'sending'}>Prendre la photo</Button>}
    </div>
  );
}
