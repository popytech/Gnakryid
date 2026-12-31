import Link from 'next/link';

/** Marque « gnakry id » des maquettes. */
export function Brand({ light = false, href = '/' }: { light?: boolean; href?: string }) {
  const main = light ? '#FFFFFF' : 'currentColor', accent = light ? '#5C8DFF' : '#165DFF';
  return (
    <Link href={href} aria-label="GNAKRY ID, accueil" className={`inline-flex min-h-11 items-center gap-2 ${light ? 'text-white' : 'text-heading'}`}>
      <svg width="28" height="28" viewBox="0 0 26 26" fill="none" aria-hidden="true">
        <rect x="2" y="21" width="22" height="3.5" rx="1" fill={main} /><rect x="6" y="5" width="5" height="16" fill={accent} />
        <rect x="11" y="5" width="7" height="3.5" fill={accent} /><rect x="15" y="11" width="4" height="10" fill={main} />
      </svg>
      <span className="text-[21px] font-medium tracking-[-0.02em]">gnakry <span className={`font-semibold ${light ? 'text-sky' : 'text-brand'}`}>id</span></span>
    </Link>
  );
}

const TONES = { verified: 'bg-ok text-ok-ink', processing: 'bg-wait text-wait-ink', refused: 'bg-no text-no-ink', none: 'bg-surface text-muted' };
const LABELS = { verified: 'Vérifié', processing: 'En cours', refused: 'Refusé', none: 'Non vérifié' };
export const Status = ({ state }: { state: keyof typeof TONES }) =>
  <span className={`inline-flex items-center rounded-full px-3 py-1 font-sans text-xs font-semibold ${TONES[state]}`}>{LABELS[state]}</span>;

export const Tile = ({ code, className = '' }: { code: string; className?: string }) =>
  <span aria-hidden className={`inline-flex size-13 shrink-0 items-center justify-center rounded-xl bg-night text-lg font-bold text-white ${className}`}>{code}</span>;

export const LEGAL = { terms: 'https://www.gnakry.africa/terms', privacy: 'https://www.gnakry.africa/privacy', help: process.env.SUPPORT_URL || 'https://www.gnakry.africa' };
