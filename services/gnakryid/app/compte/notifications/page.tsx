import { Heading, List, Messages, Row, RowBody } from '@/components/account/row';
import { Toggle } from '@/components/account/toggle';
import { NOTIFICATIONS } from '@/lib/account';
import { requireUser } from '@/lib/auth';
import { notificationAction } from '../actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const user = await requireUser('/compte/notifications');
  const { erreur } = await searchParams;
  return (
    <>
      <Heading title="Notifications" text="Choisissez les messages que vous recevez de GNAKRY, par SMS ou par e-mail." />
      <Messages erreur={erreur} />
      <List>
        <Row><RowBody title="Alertes de sécurité et de service" text="Sécurité du compte, maintenances et changements de tarifs. Toujours activées." /><Toggle label="Alertes de sécurité et de service (toujours activées)" on disabled /></Row>
        {NOTIFICATIONS.map((n) => (
          <Row key={n.id}><RowBody title={n.title} text={n.text} /><Toggle label={n.title} on={user.preferences.notif?.[n.id] ?? n.on} action={notificationAction.bind(null, n.id)} /></Row>
        ))}
      </List>
    </>
  );
}
