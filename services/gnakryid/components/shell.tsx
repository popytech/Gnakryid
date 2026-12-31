import { Brand } from '@/components/brand';
import { Input } from '@/components/ui/input';

export function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-page">
      <header className="flex h-[72px] items-center justify-between border-b bg-card px-4 sm:px-12">
        <Brand />
        <a href="/compte" className="inline-flex h-11 items-center rounded-lg border border-input px-4 text-sm font-medium text-heading">Mon compte</a>
      </header>
      <main className="mx-auto max-w-3xl space-y-5 px-4 py-8">
        <div><h1 className="title text-3xl sm:text-4xl">{title}</h1>{subtitle && <p className="mt-2 text-muted">{subtitle}</p>}</div>
        {children}
      </main>
    </div>
  );
}
export function Alert({ children, tone = 'error' }: { children: React.ReactNode; tone?: 'error' | 'info' }) {
  return <p role="status" className={`whitespace-pre-line break-words rounded-xl p-4 text-sm ${tone === 'error' ? 'bg-no text-no-ink' : 'bg-tint text-heading'}`}>{children}</p>;
}
export function Field({ label, ...props }: React.ComponentProps<typeof Input> & { label: string }) {
  return <label className="block text-[13px] font-semibold text-heading">{label}<Input className="mt-1.5 font-normal" {...props} /></label>;
}
