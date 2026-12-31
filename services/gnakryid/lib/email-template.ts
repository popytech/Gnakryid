/** Gabarit des e-mails GNAKRY ID. Tableaux et styles en ligne : seul moyen fiable dans les messageries. */

const BLUE = '#165DFF', NAVY = '#0E1A2B', INK = '#0E1A2B', MUTED = '#5B6B84', LINE = '#E3E9F5';
const SERIF = "'Fraunces', Georgia, 'Times New Roman', serif";
const SANS = "'Poppins', 'Segoe UI', Helvetica, Arial, sans-serif";

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Réseaux affichés en bas des e-mails. Une adresse vide masque l'icône ; SOCIAL_<NOM> dans .env la remplace. */
const NETWORKS = [
  ['facebook', 'Facebook', 'https://www.facebook.com/gnakrygroup'],
  ['youtube', 'YouTube', 'https://www.youtube.com/@GnakrySms'],
  ['telegram', 'Telegram', 'https://t.me/gnakrygroup'],
  ['instagram', 'Instagram', ''],
  ['linkedin', 'LinkedIn', 'https://www.linkedin.com/company/gnakry'],
  ['tiktok', 'TikTok', ''],
  ['x', 'X', ''],
  ['whatsapp', 'WhatsApp', ''],
] as const;

export const socialLinks = () => NETWORKS
  .map(([id, label, url]) => ({ id, label, url: process.env[`SOCIAL_${id.toUpperCase()}`] || url }))
  .filter((n) => n.url);

export type Email = {
  eyebrow: string;
  title: string;
  subtitle: string;
  code?: string;
  cta: { label: string; url: string };
  note: string;
};

export function renderEmail(m: Email) {
  const e = escapeHtml;
  const code = m.code ? `
  <tr><td class="px" style="padding:30px 44px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#F3F6FF;background-image:linear-gradient(180deg,#F8FAFF,#EAF0FF);border:1px solid #D5E1FF;border-radius:18px;box-shadow:0 14px 34px -18px rgba(22,93,255,.55);">
      <tr><td align="center" style="padding:22px 12px 4px;font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:2.4px;text-transform:uppercase;color:${MUTED};">Votre code à 6 chiffres</td></tr>
      <tr><td align="center" class="code" style="padding:2px 0 6px 12px;font-family:${SANS};font-size:44px;line-height:60px;font-weight:700;letter-spacing:12px;color:${BLUE};">${e(m.code)}</td></tr>
      <tr><td align="center" style="padding:0 12px 20px;font-family:${SANS};font-size:13px;color:${MUTED};">Valable 10 minutes, utilisable une seule fois</td></tr>
    </table>
  </td></tr>` : '';

  const social = socialLinks().map((n) => `<a href="${e(n.url)}" style="display:inline-block;margin:0 6px;text-decoration:none;"><img src="cid:social-${n.id}" width="40" height="40" alt="${n.label}" style="display:block;border:0;font-family:${SANS};font-size:11px;color:${NAVY};"></a>`).join('');

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${e(m.title)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Poppins:wght@400;500;600;700&display=swap');
@media (max-width:600px){
  .card{width:100%!important}
  .px{padding-left:24px!important;padding-right:24px!important}
  .h1{font-size:28px!important;line-height:36px!important}
  .code{font-size:36px!important;letter-spacing:8px!important}
}
</style>
</head>
<body style="margin:0;padding:0;background-color:#EDF1FA;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${e(m.subtitle)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EDF1FA">
<tr><td align="center" style="padding:36px 12px;">
<table role="presentation" class="card" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:560px;background-color:#FFFFFF;border-radius:26px;overflow:hidden;box-shadow:0 30px 70px -30px rgba(14,26,43,.35);">

  <tr><td class="px" bgcolor="${NAVY}" style="padding:32px 44px 40px;background-color:${NAVY};background-image:radial-gradient(circle at 92% 0%,rgba(22,93,255,.85),rgba(22,93,255,0) 55%),radial-gradient(circle at 0% 120%,rgba(92,142,255,.45),rgba(92,142,255,0) 50%);">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td><img src="cid:logo" width="38" height="38" alt="" style="display:block;border:0;"></td>
      <td style="padding-left:12px;font-family:${SANS};font-size:15px;font-weight:600;letter-spacing:2px;color:#FFFFFF;">GNAKRY ID</td>
    </tr></table>
    <div style="padding-top:34px;font-family:${SANS};font-size:11px;font-weight:600;letter-spacing:2.6px;text-transform:uppercase;color:#9DBBFF;">${e(m.eyebrow)}</div>
    <h1 class="h1" style="margin:10px 0 0;font-family:${SERIF};font-size:34px;line-height:42px;font-weight:600;color:#FFFFFF;">${e(m.title)}</h1>
  </td></tr>
  <tr><td height="4" bgcolor="${BLUE}" style="height:4px;line-height:4px;font-size:0;background-color:${BLUE};background-image:linear-gradient(90deg,${BLUE},#6E9BFF,${BLUE});">&nbsp;</td></tr>

  <tr><td class="px" style="padding:34px 44px 0;font-family:${SANS};font-size:15px;line-height:25px;color:${INK};">${e(m.subtitle)}</td></tr>
  ${code}
  <tr><td class="px" align="center" style="padding:30px 44px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td align="center" bgcolor="${BLUE}" style="border-radius:14px;background-color:${BLUE};background-image:linear-gradient(180deg,#2E6EFF,#0F4FE6);box-shadow:0 16px 30px -12px rgba(22,93,255,.7);">
        <a href="${e(m.cta.url)}" style="display:block;padding:17px 24px;font-family:${SANS};font-size:15px;font-weight:600;color:#FFFFFF;text-decoration:none;">${e(m.cta.label)} &rarr;</a>
      </td>
    </tr></table>
  </td></tr>

  <tr><td class="px" style="padding:30px 44px 38px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="border-top:1px solid ${LINE};padding-top:22px;font-family:${SANS};font-size:13px;line-height:21px;color:${MUTED};">${e(m.note)}</td>
    </tr></table>
  </td></tr>
</table>

<table role="presentation" class="card" width="560" cellpadding="0" cellspacing="0" style="width:560px;max-width:560px;">
  <tr><td align="center" style="padding:26px 24px 0;font-size:0;">${social}</td></tr>
  <tr><td align="center" style="padding:20px 24px 0;font-family:${SERIF};font-size:16px;color:${INK};">Un seul compte pour tous les services GNAKRY.</td></tr>
  <tr><td align="center" style="padding:8px 24px 0;font-family:${SANS};font-size:12px;line-height:19px;color:${MUTED};">GNAKRY ID, Conakry, Guinée<br>Message automatique, merci de ne pas y répondre.</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

const appUrl = () => (process.env.APP_URL || 'https://id.gnakry.africa').replace(/\/$/, '');

export const codeEmail = (code: string): Email => ({
  eyebrow: 'Connexion sécurisée',
  title: 'Votre accès, en un code.',
  subtitle: 'Bonjour, saisissez ce code sur la page GNAKRY ID pour continuer.',
  code,
  cta: { label: 'Saisir mon code', url: `${appUrl()}/connexion` },
  note: 'Ne partagez jamais ce code : GNAKRY ID ne vous le demandera ni par téléphone ni par message. Vous n’êtes pas à l’origine de cette demande ? Ignorez cet e-mail, votre compte reste protégé.',
});

export function noticeEmail(subject: string, text: string): Email {
  const link = text.match(/https?:\/\/\S+/)?.[0];
  const heading = subject.replace(/^GNAKRY ID\s*:?\s*/i, '');
  return {
    eyebrow: link ? 'Invitation' : 'Votre compte',
    title: link ? 'Vous êtes invité.' : heading ? heading[0].toUpperCase() + heading.slice(1) + '.' : 'Du nouveau sur votre compte.',
    subtitle: link ? text.replace(link, '').replace(/\s*:\s*$/, '.').trim() : text,
    cta: link ? { label: 'Accepter l’invitation', url: link } : { label: 'Voir mon compte', url: `${appUrl()}/compte` },
    note: 'Vous n’êtes pas à l’origine de cette action ? Connectez-vous, vérifiez la rubrique Sécurité de votre compte et contactez le support.',
  };
}
