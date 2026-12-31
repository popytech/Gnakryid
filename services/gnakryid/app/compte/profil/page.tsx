import { AtSign, Camera, Globe, Mail, Phone, SunMoon, UserRound } from 'lucide-react';
import { cookies } from 'next/headers';
import { EditRow, Heading, List, Messages, Row, RowBody } from '@/components/account/row';
import { Field } from '@/components/shell';
import { Button } from '@/components/ui/button';
import { requireUser } from '@/lib/auth';
import { codesAction, confirmAction, nameAction, photoAction, pseudoAction, themeAction } from '../actions';
import { ThemeSwitch } from './ThemeSwitch';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string; info?: string }> }) {
  const user = await requireUser('/compte/profil');
  const { erreur, info } = await searchParams;
  const raw = (await cookies()).get('gid_contact')?.value;
  const pending = raw ? (JSON.parse(raw) as { kind: 'email' | 'phone'; value: string }) : null;
  const contacts = [
    { kind: 'email' as const, icon: Mail, title: 'E-mail', type: 'email', value: user.email },
    { kind: 'phone' as const, icon: Phone, title: 'Numéro de téléphone', type: 'tel', value: user.phone },
  ];
  return (
    <>
      <Heading title="Informations personnelles" text="Gérez les informations de votre compte." />
      <Messages erreur={erreur} info={info} />
      {pending && (
        <form action={confirmAction.bind(null, pending.kind, pending.value)} className="mb-6 space-y-3 rounded-[20px] bg-tint p-6">
          <p className="font-semibold text-heading">Confirmez le changement</p>
          <Field name="current" label="Code reçu sur votre contact actuel" inputMode="numeric" autoComplete="one-time-code" required />
          <Field name="new" label={`Code reçu sur ${pending.value}`} inputMode="numeric" required />
          <Button size="lg">Confirmer</Button>
        </form>
      )}
      <List>
        <EditRow icon={Camera} title="Photo de profil" text="Modifier votre photo de profil" description="JPG ou PNG, 5 Mo maximum.">
          <form action={photoAction} className="space-y-4">
            <label className="block text-[13px] font-semibold text-heading">Nouvelle photo<input type="file" name="photo" accept="image/jpeg,image/png" required className="mt-2 block w-full text-sm" /></label>
            <Button size="lg" className="w-full">Enregistrer</Button>
          </form>
        </EditRow>
        <EditRow icon={UserRound} title="Nom" text={user.name ?? 'Ajoutez votre nom'}>
          <form action={nameAction} className="space-y-4"><Field name="name" label="Nom complet" defaultValue={user.name ?? ''} autoComplete="name" required minLength={2} /><Button size="lg" className="w-full">Enregistrer</Button></form>
        </EditRow>
        <EditRow icon={AtSign} title="Pseudo" text={user.pseudo ?? 'Ajoutez un pseudo'}>
          <form action={pseudoAction} className="space-y-4"><Field name="pseudo" label="Pseudo" defaultValue={user.pseudo ?? ''} maxLength={40} /><Button size="lg" className="w-full">Enregistrer</Button></form>
        </EditRow>
        {contacts.map((c) => (
          <EditRow key={c.kind} icon={c.icon} title={c.title} text={c.value ?? 'Non renseigné'} description="Un code est envoyé sur votre contact actuel et sur le nouveau.">
            <form action={codesAction.bind(null, c.kind)} className="space-y-4">
              <Field name="value" label={c.title} type={c.type} defaultValue={c.value ?? ''} placeholder={c.kind === 'phone' ? '+224 6XX XX XX XX' : undefined} required />
              <Button size="lg" className="w-full">Recevoir les codes</Button>
            </form>
          </EditRow>
        ))}
        <Row><RowBody icon={Globe} title="Langue" text="Français" /></Row>
        <div className="flex min-h-16 flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
          <RowBody icon={SunMoon} title="Thème" text={{ light: 'Clair', dark: 'Sombre', system: 'Système' }[user.theme]} />
          <ThemeSwitch theme={user.theme} action={themeAction} />
        </div>
      </List>
    </>
  );
}
