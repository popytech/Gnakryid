/** Attribue un rôle interne (superviseur ou administrateur technique) à un compte déjà connecté une fois. */
import { audit, pool } from '../lib/db';

const [email, role] = process.argv.slice(2);
if (!email || !['supervisor', 'tech_admin', 'none'].includes(role)) throw new Error('Usage : internal-role.ts <email> <supervisor|tech_admin|none>');
const r = await pool.query('UPDATE users SET internal_role=$2 WHERE email=$1', [email.toLowerCase(), role === 'none' ? null : role]);
await audit('script', `internal_role.${role}`, email);
console.log(r.rowCount ? 'Rôle mis à jour.' : 'Compte introuvable : connectez-vous une fois d’abord.');
await pool.end();
