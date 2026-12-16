import test from 'node:test'
import assert from 'node:assert/strict'
import { postgresStore } from '../server/storage.js'
import { demo } from '../shared/demo.js'
import { apply, blank, dot, uid } from '../shared/engine.js'

const url = process.env.TEST_DATABASE_URL
if (url)
  test('Postgres replay, competing requests, atomic snapshots, duplicate key and restart', async (t) => {
    const parsed = new URL(url)
    assert.ok(['127.0.0.1', 'localhost'].includes(parsed.hostname) && parsed.pathname === '/vpl_test')
    const db = await postgresStore(url, demo())
    t.after(() => db.close())
    let state = await db.load()
    assert.equal(state.revision, 0, 'Requires a fresh local vpl_test database')
    const id = 'tigers-eagles',
      delivery = { op: 'event', id, event: dot(6) }
    const first = apply(state, delivery)
    const keys = [uid(), uid()]
    const results = await Promise.all(keys.map((key) => db.save(first, key, delivery)))
    assert.equal(results.filter(Boolean).length, 1)
    const key = keys[results.indexOf(true)]
    assert.equal(await db.seen(key), true)
    assert.deepEqual(await db.load(), first)
    const title = { op: 'title', title: 'Village Premier League' }
    state = apply(first, title)
    assert.equal(await db.save(state, key, title), false)
    assert.equal(await db.save(state, uid(), title), true)
    for (let j = 0; j < 59; j++) {
      const command = j % 2 ? delivery : { op: 'undo', id }
      state = apply(state, command)
      assert.equal(await db.save(state, uid(), command), true)
    }
    const reopened = await postgresStore(url, blank())
    t.after(() => reopened.close())
    assert.deepEqual(await reopened.load(), state)
    assert.equal(await reopened.seen(key), true)
  })
