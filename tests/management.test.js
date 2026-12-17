import assert from 'node:assert/strict'
import test from 'node:test'
import { apply, blank, protectedPlayers, score } from '../shared/engine.js'
import { tournament } from '../shared/schema.js'
import { demo } from '../shared/demo.js'
import { autoCrests, mascots, nextCrest } from '../shared/mascots.js'
import { publicLink } from '../src/links.js'

test('Eight new teams get unique stored crests including identical team colours', () => {
  let t = blank()
  for (const source of demo().teams) {
    const team = { ...source, logo: '', color: '#06b6d4' }
    const expected = nextCrest(t.teams, team)
    t = apply(t, { op: 'team', team })
    assert.equal(t.teams.at(-1).logo, expected)
  }
  assert.deepEqual(new Set(t.teams.map((x) => x.logo)), new Set(Object.keys(mascots)))
  assert.throws(() => apply(t, { op: 'team', team: { ...t.teams[1], logo: t.teams[0].logo } }), /crest/)
  tournament.parse(t)
})
test('Legacy duplicate logos use distinct fallback crests without rewriting history', () => {
  const t = demo()
  for (const team of t.teams) team.logo = 'eagle'
  const display = autoCrests(t.teams)
  assert.equal(new Set(t.teams.map((x) => display.get(x.id) || x.logo)).size, 8)
  assert.ok(t.teams.every((team) => team.logo === 'eagle'))
})
test('Delete an unused reserve only, keeping recorded XIs and scoring intact', () => {
  const t = demo()
  const locked = protectedPlayers(t, 'DT')
  assert.equal(locked.size, 11)
  const cmd = { op: 'removeReserve', id: 'DT', player: 'DT11' }
  const next = apply(t, cmd)
  assert.equal(next.teams[0].players.length, 11)
  assert.equal(t.teams[0].players.length, 12)
  assert.throws(() => apply(t, { ...cmd, player: 'DT9' }), /playing XI/)
  assert.throws(() => apply(t, { ...cmd, player: 'RE11' }), /No such player/)
  assert.throws(
    () => apply(t, { op: 'removeTeam', id: 'DT', fixtures: ['tigers-eagles', 'league-1'] }),
    /protected/,
  )
  assert.deepEqual(t.matches, next.matches)
  for (const [j, match] of t.matches.entries()) {
    const first = score(t, match),
      second = score(next, next.matches[j])
    assert.equal(first.result, second.result)
    assert.equal(first.i?.runs, second.i?.runs)
  }
  tournament.parse(next)
})
test('Pre-play replacement requires a valid XI, captain and keeper', () => {
  const t = demo()
  t.matches = []
  const team = structuredClone(t.teams[0])
  team.players.shift()
  assert.throws(() => apply(t, { op: 'team', team }), /captain/)
  team.captain = team.players[0].id
  const next = apply(t, { op: 'team', team })
  assert.equal(next.teams[0].players.length, 11)
  team.players.pop()
  assert.throws(() => apply(next, { op: 'team', team }))
})
test('Delete a team with only the explicitly reviewed scheduled fixtures', () => {
  const t = demo()
  t.matches = t.matches.filter((x) => !x.events.length)
  const remove = { op: 'removeTeam', id: 'LW' }
  assert.throws(() => apply(t, remove), /linked fixtures/)
  assert.throws(() => apply(t, { ...remove, fixtures: ['league-7'] }), /linked fixtures/)
  const next = apply(t, { ...remove, fixtures: ['league-6'] })
  assert.equal(next.teams.length, 7)
  assert.deepEqual(next.matches, t.matches.slice(1))
  assert.equal(next.revision, t.revision + 1)
  assert.equal(apply(next, { op: 'removeTeam', id: 'DT' }).teams.length, 6)
  tournament.parse(next)
})
test('OBS directs Render users to Vercel for the selected match and keeps local testing local', () => {
  const remote = 'https://vpl-cricket-2027.onrender.com'
  const site = 'https://vpl-cricket-2027.vercel.app'
  assert.equal(publicLink(remote, 'm-1', 'overlay'), site + '/overlay/m-1')
  assert.equal(publicLink(remote, 'm-2'), site + '/match/m-2')
  assert.equal(publicLink('http://localhost:3000', 'm-1', 'overlay'), 'http://localhost:3000/overlay/m-1')
  assert.equal(
    publicLink('http://localhost:3000', 'm-1', 'overlay', true),
    'http://localhost:3000/?overlay=m-1',
  )
})
