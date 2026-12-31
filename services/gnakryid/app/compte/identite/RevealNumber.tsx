'use client';
import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';
import { revealNumber } from './actions';

export function RevealNumber({ last }: { last: string }) {
  const [full, setFull] = useState<string | null>(null);
  return (
    <span className="flex items-center gap-2 font-semibold text-heading">
      {full ?? `•••• ${last}`}
      <button type="button" aria-label={full ? 'Masquer le numéro' : 'Afficher le numéro en entier'} onClick={async () => setFull(full ? null : await revealNumber())}
        className="flex size-11 cursor-pointer items-center justify-center rounded-full hover:bg-surface">{full ? <EyeOff aria-hidden className="size-4" /> : <Eye aria-hidden className="size-4" />}</button>
    </span>
  );
}
