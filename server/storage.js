import pg from 'pg'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { apply } from '../shared/engine.js'
import { tournament } from '../shared/schema.js'

function serialize(c, next) {
  return JSON.stringify(c.op === 'draw' ? { ...c, result: next.draw } : c)
}

export function sqliteStore(file, initial) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true })
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
  CREATE TABLE IF NOT EXISTS state (id INTEGER PRIMARY KEY CHECK(id=1), data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vpl_cups (id TEXT PRIMARY KEY, data TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS vpl_cup_journal (
    cup_id TEXT REFERENCES vpl_cups(id), revision INTEGER, key TEXT, time INTEGER, command TEXT NOT NULL,
    PRIMARY KEY (cup_id, revision), UNIQUE(cup_id,key));
  CREATE TABLE IF NOT EXISTS journal (revision INTEGER PRIMARY KEY, key TEXT UNIQUE, time INTEGER, command TEXT NOT NULL);`)
  db.prepare('INSERT OR IGNORE INTO state VALUES(1,?)').run(JSON.stringify(initial))
  const read = db.prepare('SELECT data FROM state WHERE id=1')
  const find = db.prepare('SELECT revision FROM journal WHERE key=?')
  const log = db.prepare('INSERT OR IGNORE INTO journal VALUES(?,?,?,?)')
  const write = db.prepare('UPDATE state SET data=? WHERE id=1')
  return {
    list: () =>
      db
        .prepare('SELECT id FROM vpl_cups ORDER BY rowid')
        .all()
        .map((x) => x.id),
    create: (id, state) => db.prepare('INSERT INTO vpl_cups VALUES(?,?)').run(id, JSON.stringify(state)),
    load(cup = 'main') {
      const row = cup === 'main' ? read.get() : db.prepare('SELECT data FROM vpl_cups WHERE id=?').get(cup)
      return tournament.parse(JSON.parse(row.data))
    },
    seen: (key, cup = 'main') =>
      cup === 'main'
        ? !!find.get(key)
        : !!db.prepare('SELECT 1 FROM vpl_cup_journal WHERE cup_id=? AND key=?').get(cup, key),
    save(next, key, c, cup = 'main') {
      db.exec('BEGIN IMMEDIATE')
      try {
        const args = [next.revision, key, Date.now(), serialize(c, next)]
        const saved =
          cup === 'main'
            ? log.run(...args).changes
            : db.prepare('INSERT OR IGNORE INTO vpl_cup_journal VALUES(?,?,?,?,?)').run(cup, ...args)
                .changes
        if (saved) {
          if (cup === 'main') write.run(JSON.stringify(next))
          else db.prepare('UPDATE vpl_cups SET data=? WHERE id=?').run(JSON.stringify(next), cup)
        }
        db.exec('COMMIT')
        return !!saved
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
    close: () => db.close(),
  }
}

export async function postgresStore(databaseUrl, initial) {
  const u = new URL(databaseUrl)
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname)
  for (const k of [
    'ssl',
    'sslmode',
    'sslcert',
    'sslkey',
    'sslrootcert',
    'channel_binding',
    'uselibpqcompat',
  ])
    u.searchParams.delete(k)
  const pool = new pg.Pool({
    connectionString: u.href,
    ssl: local ? false : { rejectUnauthorized: true },
    enableChannelBinding: !local,
    max: 2,
    idleTimeoutMillis: 90000,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
  })
  pool.on('error', () => console.error('Database connection dropped. The next request will reconnect.'))
  try {
    await pool.query(`CREATE TABLE IF NOT EXISTS vpl_checkpoint(
      id smallint PRIMARY KEY CHECK(id=1),revision integer NOT NULL,data jsonb NOT NULL);
      CREATE TABLE IF NOT EXISTS vpl_cups(id uuid PRIMARY KEY, revision integer NOT NULL,data jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now());
      CREATE TABLE IF NOT EXISTS vpl_cup_journal(cup_id uuid REFERENCES vpl_cups(id),revision integer NOT NULL,
        edit_key uuid NOT NULL, saved_at timestamptz NOT NULL DEFAULT now(),command jsonb NOT NULL,
        PRIMARY KEY(cup_id,revision), UNIQUE(cup_id,edit_key));
      CREATE TABLE IF NOT EXISTS vpl_journal(revision integer PRIMARY KEY,edit_key uuid UNIQUE NOT NULL,
      saved_at timestamptz NOT NULL DEFAULT now(),command jsonb NOT NULL);`)
    await pool.query('INSERT INTO vpl_checkpoint VALUES(1,$1,$2) ON CONFLICT DO NOTHING', [
      initial.revision,
      JSON.stringify(initial),
    ])
  } catch (error) {
    await pool.end()
    throw error
  }
  return {
    async list() {
      return (await pool.query('SELECT id FROM vpl_cups ORDER BY created_at,id')).rows.map((row) => row.id)
    },
    async create(id, state) {
      await pool.query('INSERT INTO vpl_cups(id,revision,data) VALUES($1,$2,$3::jsonb)', [
        id,
        state.revision,
        JSON.stringify(state),
      ])
    },
    async load(cup = 'main') {
      const main = cup === 'main'
      const {
        rows: [row],
      } = await pool.query(
        `
        SELECT c.data,c.revision,(SELECT json_agg(json_build_object('n',j.revision,'op',j.command)
        ORDER BY j.revision) FROM ${main ? 'vpl_journal' : 'vpl_cup_journal'} j WHERE j.revision>c.revision
        ${main ? '' : 'AND j.cup_id=c.id'}) AS tail
        FROM ${main ? 'vpl_checkpoint' : 'vpl_cups'} c WHERE c.id=$1`,
        [main ? 1 : cup],
      )
      let state = tournament.parse(row.data)
      if (state.revision !== row.revision) throw Error('Invalid checkpoint revision')
      for (const item of row.tail || []) {
        if (item.n !== state.revision + 1 || !['event', 'undo', 'video'].includes(item.op.op))
          throw Error('Invalid journal')
        state = apply(state, item.op)
      }
      return state
    },
    async seen(key, cup = 'main') {
      const query =
        cup === 'main'
          ? pool.query('SELECT 1 FROM vpl_journal WHERE edit_key=$1', [key])
          : pool.query('SELECT 1 FROM vpl_cup_journal WHERE edit_key=$1 AND cup_id=$2', [key, cup])
      return (await query).rowCount === 1
    },
    // Both stores use the same replay logic. The old single-tournament tables stay intact.
    async save(next, key, c, cup = 'main') {
      const main = cup === 'main'
      const insert = main
        ? 'INSERT INTO vpl_journal(revision,edit_key,command) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision'
        : 'INSERT INTO vpl_cup_journal(revision,edit_key,command,cup_id) VALUES($1,$2,$3::jsonb,$4) ON CONFLICT DO NOTHING RETURNING revision,cup_id'
      const args = [next.revision, key, serialize(c, next)]
      if (!main) args.push(cup)
      const snapshot = next.revision % 60 === 0 || !['event', 'undo', 'video'].includes(c.op)
      const result = snapshot
        ? await pool.query(
            `WITH saved AS (${insert}) UPDATE ${main ? 'vpl_checkpoint' : 'vpl_cups'} c SET revision=saved.revision,data=$${args.length + 1}::jsonb
         FROM saved WHERE c.id=${main ? '1' : 'saved.cup_id'} RETURNING c.revision`,
            [...args, JSON.stringify(next)],
          )
        : await pool.query(insert, args)
      return result.rowCount === 1
    },
    close: () => pool.end(),
  }
}
