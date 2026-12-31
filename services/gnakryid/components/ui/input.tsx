import * as React from 'react';
import { cn } from '@/lib/utils';

export function Input({ className, ...props }: React.ComponentProps<'input'>) {
  return <input className={cn('flex h-[52px] w-full rounded-lg border border-input bg-card px-4 text-[15px] text-heading outline-none placeholder:text-muted focus-visible:border-brand focus-visible:ring-[3px] focus-visible:ring-brand/20 disabled:opacity-50', className)} {...props} />;
}
