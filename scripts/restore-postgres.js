import { mkdtempSync, rmSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { DatabaseSync } from 'node:sqlite'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
import { postgresStore } from '../server/storage.js'

const backup = process.argv[2]
const destination = process.env.RESTORE_DATABASE_URL
if (!backup || !destination)
  throw Error('Supply a JSON export and set RESTORE_DATABASE_URL to an empty database.')
const dir = mkdtempSync(join(tmpdir(), 'vpl-restore-'))
try {
  const file = join(dir, 'checked.db')
  execFileSync(process.execPath, [fileURLToPath(new URL('./restore.js', import.meta.url)), backup, file])
  const db = new DatabaseSync(file, { readOnly: true })
  const state = JSON.parse(db.prepare('SELECT data FROM state WHERE id=1').get().data)
  db.close()
  // Initialisation only inserts if the singleton is absent. Never overwrite live edits.
  const remote = await postgresStore(destination, state)
  try {
    const loaded = await remote.load()
    if (!isDeepStrictEqual(loaded, state))
      throw Error('Destination already has another scorebook. Use a fresh database.')
    console.log('Verified PostgreSQL snapshot at revision', loaded.revision)
  } finally {
    await remote.close()
  }
} finally {
  rmSync(dir, { recursive: true, force: true })
}
