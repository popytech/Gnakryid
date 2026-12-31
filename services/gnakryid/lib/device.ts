/** « Windows · Chrome » à partir de l'en-tête du navigateur. */
export function device(agent = '') {
  const os = /Android/.test(agent) ? 'Android' : /iPhone|iPad/.test(agent) ? 'iPhone ou iPad' : /Windows/.test(agent) ? 'Windows' : /Mac OS/.test(agent) ? 'Mac' : /Linux/.test(agent) ? 'Linux' : 'Appareil';
  const browser = /Edg\//.test(agent) ? 'Edge' : /OPR\//.test(agent) ? 'Opera' : /Firefox/.test(agent) ? 'Firefox' : /Chrome/.test(agent) ? 'Chrome' : /Safari/.test(agent) ? 'Safari' : 'Navigateur';
  return { name: `${os} · ${browser}`, mobile: /Android|iPhone|iPad|Mobile/.test(agent) };
}
export const initials = (name: string | null, fallback = '') =>
  (name?.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || fallback.replace(/\D/g, '').slice(-2) || fallback.slice(0, 2)).toUpperCase();
