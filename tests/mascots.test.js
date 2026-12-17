import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { autoCrests, mascots } from '../shared/mascots.js'
test('Team colours select distinct crests without changing records', () => {
  const teams = Array.from({ length: 8 }, (_, id) =>
    Object.freeze({ id, logo: '', color: id ? '#06b6d4' : '#ff4000' }),
  )
  const assigned = autoCrests(teams)
  assert.equal(assigned.get(0), 'tiger')
  assert.equal(assigned.get(1), 'eagle')
  assert.equal(new Set(assigned.values()).size, 8)
  for (const name of Object.keys(mascots))
    assert.ok(existsSync(new URL('../public/teams/' + name + '.webp', import.meta.url)))
})
test('Respect custom uploads and skip mascots already assigned by the organiser', () => {
  const teams = [
    { id: 1, logo: 'tiger' },
    { id: 2, logo: 'data:image/webp;base64,YQ==' },
    { id: 3, logo: '', color: '#ff5300' },
  ]
  const assigned = autoCrests(teams)
  assert.equal(assigned.size, 1)
  assert.ok(assigned.get(3))
  assert.notEqual(assigned.get(3), 'tiger')
})
