'use client';
import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { createKey } from './actions';

export function KeyBox({ exists }: { exists: boolean }) {
  const [key, setKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [busy, start] = useTransition();
  return (
    <div className="mt-5">
      {key && (
        <div role="status" className="mb-4 rounded-2xl bg-night p-5">
          <p className="text-[13px] text-[#C8D1E0]">Copiez votre clé maintenant : elle ne sera plus affichée.</p>
          <code className="mt-2 block break-all text-sm text-[#9FE3B5]">{key}</code>
          <Button size="sm" className="mt-3" onClick={() => navigator.clipboard.writeText(key).then(() => setCopied(true))}>{copied ? 'Clé copiée' : 'Copier la clé'}</Button>
        </div>
      )}
      <Button size="lg" variant={exists ? 'outline' : 'default'} disabled={busy}
        onClick={() => { if (!exists || confirm('L’ancienne clé cessera de fonctionner. Continuer ?')) start(async () => { setKey((await createKey()).apiKey); setCopied(false); }); }}>
        {exists ? 'Renouveler la clé' : 'Créer ma clé API'}
      </Button>
    </div>
  );
}
