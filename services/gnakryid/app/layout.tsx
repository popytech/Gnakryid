import './globals.css';
import { Fraunces, Poppins } from 'next/font/google';
import { cookies } from 'next/headers';

const fraunces = Fraunces({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-fraunces' });
const poppins = Poppins({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-poppins' });

export const metadata = { title: 'GNAKRY ID', description: 'Un seul compte pour tous les produits GNAKRY.' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get('gid_theme')?.value;
  const mode = theme === 'dark' || theme === 'system' ? theme : 'light';
  return <html lang="fr" className={`${fraunces.variable} ${poppins.variable} ${mode}`}><body className="min-h-screen antialiased">{children}</body></html>;
}
