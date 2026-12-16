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
  CREATE TABLE IF NOT EXISTS journal (revision INTEGER PRIMARY KEY, key TEXT UNIQUE, time INTEGER, command TEXT NOT NULL);`)
  db.prepare('INSERT OR IGNORE INTO state VALUES(1,?)').run(JSON.stringify(initial))
  const read = db.prepare('SELECT data FROM state WHERE id=1')
  const find = db.prepare('SELECT revision FROM journal WHERE key=?')
  const log = db.prepare('INSERT OR IGNORE INTO journal VALUES(?,?,?,?)')
  const write = db.prepare('UPDATE state SET data=? WHERE id=1')
  return {
    load: () => tournament.parse(JSON.parse(read.get().data)),
    seen: (key) => !!find.get(key),
    save(next, key, c) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const saved = log.run(next.revision, key, Date.now(), serialize(c, next)).changes
        if (saved) write.run(JSON.stringify(next))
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
    async load() {
      const {
        rows: [row],
      } = await pool.query(`
        SELECT c.data,c.revision,(SELECT json_agg(json_build_object('n',j.revision,'op',j.command)
        ORDER BY j.revision) FROM vpl_journal j WHERE j.revision>c.revision) AS tail
        FROM vpl_checkpoint c WHERE c.id=1`)
      let state = tournament.parse(row.data)
      if (state.revision !== row.revision) throw Error('Invalid checkpoint revision')
      for (const item of row.tail || []) {
        if (item.n !== state.revision + 1 || !['event', 'undo', 'video'].includes(item.op.op))
          throw Error('Invalid journal')
        state = apply(state, item.op)
      }
      return state
    },
    async seen(key) {
      return (await pool.query('SELECT revision FROM vpl_journal WHERE edit_key=$1', [key])).rowCount === 1
    },
    // Single SQL round trip per ball, with atomic checkpointing for structural edits.
    async save(next, key, c) {
      const insert =
        'INSERT INTO vpl_journal(revision,edit_key,command) VALUES($1,$2,$3::jsonb) ON CONFLICT DO NOTHING RETURNING revision'
      const args = [next.revision, key, serialize(c, next)]
      const snapshot = next.revision % 60 === 0 || !['event', 'undo', 'video'].includes(c.op)
      const result = snapshot
        ? await pool.query(
            `WITH saved AS (${insert}) UPDATE vpl_checkpoint c SET revision=saved.revision,data=$4::jsonb
         FROM saved WHERE c.id=1 RETURNING c.revision`,
            [...args, JSON.stringify(next)],
          )
        : await pool.query(insert, args)
      return result.rowCount === 1
    },
    close: () => pool.end(),
  }
}
