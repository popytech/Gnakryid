import * as React from 'react';
import { cn } from '@/lib/utils';

export const Card = ({ className, ...props }: React.ComponentProps<'div'>) => <div className={cn('rounded-[20px] border bg-card text-card-foreground', className)} {...props} />;
export const CardHeader = ({ className, ...props }: React.ComponentProps<'div'>) => <div className={cn('flex flex-col space-y-1.5 p-6 pb-3', className)} {...props} />;
export const CardTitle = ({ className, ...props }: React.ComponentProps<'h2'>) => <h2 className={cn('text-lg font-semibold leading-snug', className)} {...props} />;
export const CardContent = ({ className, ...props }: React.ComponentProps<'div'>) => <div className={cn('p-6 pt-0', className)} {...props} />;
