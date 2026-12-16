import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { demo } from '../shared/demo.js'
import { metrics } from '../shared/engine.js'
test('restore a portable backup and refuse to replace any existing database', (t) => {
  const path = mkdtempSync(join(tmpdir(), 'vpl-recovery-'))
  t.after(() => rmSync(path, { recursive: true, force: true }))
  const json = join(path, 't.json'),
    db = join(path, 'restored.db')
  const state = demo()
  writeFileSync(json, JSON.stringify(state))
  const restore = () =>
    execFileSync(process.execPath, ['scripts/restore.js', json, db], { stdio: 'pipe' })
  restore()
  assert.throws(restore)
  const conn = new DatabaseSync(db)
  const saved = JSON.parse(conn.prepare('SELECT data FROM state').get().data)
  conn.close()
  assert.deepEqual(saved, state)
  const lines = JSON.parse(
    execFileSync(process.execPath, ['scripts/season.js', json], { encoding: 'utf8' }),
  )
  assert.deepEqual(lines, metrics(state).players)
})
