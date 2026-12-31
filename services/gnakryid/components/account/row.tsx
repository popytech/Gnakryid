import { ChevronRight, type LucideIcon } from 'lucide-react';
import { Alert } from '@/components/shell';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';

export const List = ({ children }: { children: React.ReactNode }) => <div className="divide-y divide-line overflow-hidden rounded-[20px] border bg-card">{children}</div>;

export function RowBody({ icon: Icon, title, text }: { icon?: LucideIcon; title: React.ReactNode; text?: React.ReactNode }) {
  return (
    <>
      {Icon && <Icon aria-hidden className="size-5 shrink-0 text-heading" />}
      <span className="min-w-0 flex-1"><span className="block text-[15px] font-semibold text-heading">{title}</span>
        {text && <span className="mt-0.5 block break-words text-sm leading-normal text-muted">{text}</span>}</span>
    </>
  );
}
export const Row = ({ children }: { children: React.ReactNode }) => <div className="flex min-h-16 items-center gap-4 px-5 py-4 sm:px-6">{children}</div>;

/** Ligne qui ouvre sa modification dans une fenêtre. */
export function EditRow({ icon, title, text, heading, description, children }: { icon?: LucideIcon; title: string; text?: React.ReactNode; heading?: string; description?: string; children: React.ReactNode }) {
  return (
    <Dialog>
      <DialogTrigger className="flex min-h-16 w-full cursor-pointer items-center gap-4 px-5 py-4 text-left hover:bg-tile sm:px-6">
        <RowBody icon={icon} title={title} text={text} /><ChevronRight aria-hidden className="size-5 shrink-0 text-muted" />
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto rounded-[20px] bg-card">
        <DialogHeader><DialogTitle className="title text-2xl">{heading ?? title}</DialogTitle>{description && <DialogDescription>{description}</DialogDescription>}</DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

export function Heading({ title, text, extra }: { title: string; text: string; extra?: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h1 className="title flex flex-wrap items-center gap-3 text-[32px] font-semibold leading-tight">{title}{extra}</h1>
      <p className="mt-2 text-[15px] text-muted">{text}</p>
    </div>
  );
}
export function Messages({ erreur, info }: { erreur?: string; info?: string }) {
  if (!erreur && !info) return null;
  return <div className="mb-6"><Alert tone={erreur ? 'error' : 'info'}>{erreur ?? info}</Alert></div>;
}
