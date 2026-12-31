/** Listes de sanctions : liste consolidée publique de l'ONU, importée et comparée chez nous. */
import { pool, q } from './db';
import { normalize } from './rules';

export const UN_LIST = 'https://scsanctions.un.org/resources/xml/en/consolidated.xml';

const tags = (xml: string, tag: string) => [...xml.matchAll(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'g'))].map((m) => m[1]);
const tag = (xml: string, name: string) => tags(xml, name)[0]?.trim() ?? '';

export function parseUnList(xml: string) {
  return [...tags(xml, 'INDIVIDUAL'), ...tags(xml, 'ENTITY')].map((e) => ({
    id: tag(e, 'DATAID'),
    name: ['FIRST_NAME', 'SECOND_NAME', 'THIRD_NAME', 'FOURTH_NAME'].map((t) => tag(e, t)).filter(Boolean).join(' '),
    aliases: tags(e, 'ALIAS_NAME').map((s) => s.trim()).filter(Boolean),
    birthDates: [...tags(e, 'INDIVIDUAL_DATE_OF_BIRTH')].flatMap((d) => [...tags(d, 'DATE'), ...tags(d, 'YEAR')]).map((s) => s.slice(0, 10)),
  })).filter((e) => e.id && e.name);
}

export async function importSanctions() {
  const res = await fetch(UN_LIST, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`Liste ONU indisponible (${res.status})`);
  const entries = parseUnList(await res.text());
  if (entries.length < 100) throw new Error('Liste ONU incomplète : import annulé');
  for (const e of entries)
    await pool.query(
      `INSERT INTO sanctions (id,name,aliases,birth_dates,source) VALUES ($1,$2,$3,$4,'ONU')
       ON CONFLICT (id) DO UPDATE SET name=$2, aliases=$3, birth_dates=$4`,
      [e.id, e.name, e.aliases, e.birthDates],
    );
  return entries.length;
}

export function matchName(person: { name: string; birthDate?: string | null }, entry: { name: string; aliases: string[]; birth_dates: string[] }) {
  const mine = new Set(normalize(person.name).split(' '));
  if (mine.size < 2) return null;
  const hit = [entry.name, ...entry.aliases].some((candidate) => {
    const words = normalize(candidate).split(' ');
    const common = words.filter((w) => mine.has(w)).length;
    return common >= 2 && common / Math.max(words.length, mine.size) >= 0.66;
  });
  if (!hit) return null;
  const born = person.birthDate;
  return born && entry.birth_dates.some((d) => d === born) ? ('confirmed' as const) : ('possible' as const);
}

export async function screen(people: { name: string; birthDate?: string | null }[]) {
  const list = await q<{ name: string; aliases: string[]; birth_dates: string[] }>('SELECT name, aliases, birth_dates FROM sanctions');
  if (!list.length) throw new Error('Liste de sanctions vide : lancez l’import avant toute décision');
  return people.flatMap((p) => {
    const found = list.map((e) => matchName(p, e)).filter(Boolean);
    return found.length ? [{ name: p.name, match: found.includes('confirmed') ? ('confirmed' as const) : ('possible' as const) }] : [];
  });
}
