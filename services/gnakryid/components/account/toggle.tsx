'use client';
import { useOptimistic, useTransition } from 'react';
import { Switch } from '@/components/ui/switch';

/** Interrupteur qui enregistre tout de suite. */
export function Toggle({ on, label, action, disabled = false }: { on: boolean; label: string; action?: (on: boolean) => Promise<void>; disabled?: boolean }) {
  const [value, setValue] = useOptimistic(on);
  const [busy, start] = useTransition();
  return (
    <span className="inline-flex size-11 shrink-0 items-center justify-center">
      <Switch checked={value} disabled={disabled || busy} aria-label={label} className="cursor-pointer"
        onCheckedChange={(next) => start(async () => { setValue(next); await action?.(next); })} />
    </span>
  );
}
