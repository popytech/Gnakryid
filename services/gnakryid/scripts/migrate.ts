import { readFile } from 'node:fs/promises';
import { pool } from '../lib/db';

await pool.query(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
console.log('Base à jour.');
await pool.end();
