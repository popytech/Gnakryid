'use client';
import { AppWindow, Bell, House, IdCard, Shield, UserRound } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const ITEMS = [
  ['/compte', 'Accueil', House], ['/compte/profil', 'Profil', UserRound], ['/compte/identite', 'Identité', IdCard],
  ['/compte/applications', 'Applications', AppWindow], ['/compte/securite', 'Sécurité', Shield], ['/compte/notifications', 'Notifications', Bell],
] as const;

export function AccountNav() {
  const path = usePathname();
  return (
    <nav aria-label="Mon compte" className="flex gap-1 overflow-x-auto lg:flex-col">
      {ITEMS.map(([href, label, Icon]) => (
        <Link key={href} href={href} aria-current={path === href ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center gap-3.5 rounded-xl px-4 text-[15px] text-heading hover:bg-surface ${path === href ? 'bg-active font-semibold' : ''}`}>
          <Icon aria-hidden className="size-5" />{label}
        </Link>
      ))}
    </nav>
  );
}
