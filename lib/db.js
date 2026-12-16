// Base de datos: Neon Postgres en Vercel (DATABASE_URL) o PGlite (Postgres embebido) en local.
import 'server-only';

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS groups (
     id TEXT PRIMARY KEY,
     name TEXT NOT NULL,
     budget INTEGER,
     event_date TEXT,
     place TEXT,
     note TEXT,
     rules_text TEXT NOT NULL DEFAULT '',
     single_cycle BOOLEAN NOT NULL DEFAULT FALSE,
     admin_v INTEGER NOT NULL DEFAULT 1,
     drawn_at TIMESTAMPTZ,
     created_at TIMESTAMPTZ NOT NULL DEFAULT now()
   )`,
  `CREATE TABLE IF NOT EXISTS participants (
     id TEXT PRIMARY KEY,
     group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
     name TEXT NOT NULL,
     pos INTEGER NOT NULL,
     link_v INTEGER NOT NULL DEFAULT 1,
     assignment TEXT,
     wishlist TEXT NOT NULL DEFAULT '',
     wishlist_at TIMESTAMPTZ,
     opened_at TIMESTAMPTZ
   )`,
  `CREATE INDEX IF NOT EXISTS participants_group ON participants(group_id)`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS hidden_bans TEXT`,
  `ALTER TABLE groups ADD COLUMN IF NOT EXISTS prev_name TEXT`,
];

let ready;

async function connect() {
  const url = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  let query;
  if (url) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(url);
    query = (text, params = []) => sql.query(text, params);
  } else {
    if (process.env.VERCEL) throw Object.assign(new Error('Falta la base de datos: conecta Neon en Vercel (Storage) y redespliega.'), { expose: true });
    const { PGlite } = await import('@electric-sql/pglite');
    const g = globalThis;
    g.__pglite ??= new PGlite('./.pglite');
    query = async (text, params = []) => (await g.__pglite.query(text, params)).rows;
  }
  for (const stmt of SCHEMA) await query(stmt);
  return query;
}

/** q('SELECT … $1', [x]) → filas */
export async function q(text, params) {
  ready ??= connect().catch((e) => {
    ready = undefined;
    throw e;
  });
  return (await ready)(text, params);
}
