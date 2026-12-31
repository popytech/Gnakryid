'use client';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useTransition } from 'react';

export function ThemeSwitch({ theme, action }: { theme: string; action: (t: string) => Promise<void> }) {
  const [busy, start] = useTransition();
  return (
    <div role="group" aria-label="Thème" className="flex gap-1 rounded-full border p-1">
      {([['light', 'Clair', Sun], ['dark', 'Sombre', Moon], ['system', 'Système', Monitor]] as const).map(([id, label, Icon]) => (
        <button key={id} type="button" aria-label={label} aria-pressed={theme === id} disabled={busy} onClick={() => start(() => action(id))}
          className={`flex size-11 cursor-pointer items-center justify-center rounded-full ${theme === id ? 'bg-night text-white' : 'text-heading hover:bg-surface'}`}>
          <Icon aria-hidden className="size-4" />
        </button>
      ))}
    </div>
  );
}
