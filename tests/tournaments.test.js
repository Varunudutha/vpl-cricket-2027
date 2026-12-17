import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { io } from 'socket.io-client'
import { service } from '../server/index.js'
import { demo } from '../shared/demo.js'
import { apply, uid, dot, score, blank } from '../shared/engine.js'
import { honours } from '../shared/results.js'
import { withCup, publicLink, tournamentLink } from '../src/links.js'

const result = (t) => honours(t, Object.fromEntries(t.matches.map((m) => [m.id, score(t, m)])))
function finished(stage) {
  const t = demo()
  t.matches = [t.matches[2]]
  t.matches[0].stage = stage
  t.teams = t.teams.filter((x) => [t.matches[0].a, t.matches[0].b].includes(x.id))
  return t
}
test('Champions follow the deciding final, ties, undo, scores and shared awards', () => {
  const t = finished('Final')
  const m = t.matches[0]
  const r = result(t)
  assert.equal(r.winner.code, 'RE')
  assert.equal(r.result, 'won by 17 runs')
  assert.equal(r.runner.code, 'LW')
  assert.deepEqual(
    r.details.map((d) => d.stat),
    ['157/4', '140/5'],
  )
  assert.deepEqual(r.awards[2].names, ['3 tied leaders'])
  const live = apply(t, { op: 'undo', id: m.id })
  assert.equal(result(live).winner, undefined)
  t.matches.push({ ...m, id: 'replay', when: '2027-01-20T09:00', events: [] })
  assert.equal(result(t).winner, undefined)
  const tie = finished('Final')
  const f = tie.matches[0]
  const starts = f.events.filter((x) => x.type === 'start')
  f.overs = 1
  f.events = starts.flatMap((e) => [e, ...Array.from({ length: 6 }, () => dot())])
  assert.match(result(tie).hint, /tied/)
  assert.equal(result(tie).winner, undefined)
  f.stage = 'League'
  assert.throws(() => apply(tie, { op: 'league', closed: true }), /clear leader/)
})
test('League title requires explicit confirmation and a unique leader. Undo invalidates it', () => {
  const t = finished('League')
  const id = t.matches[0].id
  const confirm = { op: 'league', closed: true }
  assert.equal(result(t).winner, undefined)
  assert.equal(result(t).candidate.code, 'RE')
  const closed = apply(t, confirm)
  assert.equal(result(closed).winner.code, 'RE')
  assert.equal(result(closed).details[0].stat, '2 PTS')
  assert.equal(result(apply(closed, { ...confirm, closed: false })).winner, undefined)
  const changed = apply(closed, { op: 'undo', id })
  assert.equal(changed.leagueClosed, undefined)
  assert.throws(() => apply(changed, confirm), /clear leader/)
  assert.throws(() => apply(finished('Final'), confirm), /clear leader/)
})
test('Public tournament, WhatsApp, scorer and OBS links retain cup IDs, legacy links unchanged', () => {
  const origin = 'https://vpl-cricket-2027.onrender.com',
    web = 'https://vpl-cricket-2027.vercel.app'
  const id = uid()
  assert.equal(publicLink(origin, 'a', 'overlay', false, id), web + '/overlay/a?cup=' + id)
  assert.equal(publicLink(origin, 'a', 'match', false, id), web + '/match/a?cup=' + id)
  assert.equal(withCup('/admin?match=a', id), '/admin?match=a&cup=' + id)
  assert.equal(tournamentLink(origin, id), web + '/?cup=' + id)
  assert.equal(tournamentLink(origin, 'main'), web + '/')
})
test(
  'Isolated tournaments, rosters, sockets, retries, backups and replay across restart',
  { timeout: 20000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'vpl-cups-'))
    const origin = 'http://localhost:3000',
      password = uid()
    const config = { file: join(dir, 'cups.db'), seed: true, origin, password }
    if (process.env.CUPS_TEST_DATABASE_URL) {
      const u = new URL(process.env.CUPS_TEST_DATABASE_URL)
      assert.ok(u.hostname === '127.0.0.1' && u.pathname === '/vpl_cups')
      config.databaseUrl = u.href
    }
    let app = await service(config),
      url,
      cookie = ''
    const sockets = []
    t.after(async () => {
      sockets.forEach((s) => s.close())
      await app.close()
      rmSync(dir, { recursive: true, force: true })
    })
    async function listen() {
      app.http.listen(0, '127.0.0.1')
      await once(app.http, 'listening')
      url = 'http://127.0.0.1:' + app.http.address().port + '/api/'
    }
    await listen()
    const post = (path, body) =>
      fetch(url + path, {
        method: 'POST',
        headers: { origin, cookie, 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })
    const read = async (path = 'public') => (await fetch(url + path, { headers: { cookie } })).json()
    const from = (id) => 'public?cup=' + id
    const main = (await read()).state
    const a = uid(),
      b = uid(),
      first = { id: a, title: 'Practice' }
    assert.equal((await post('tournaments', first)).status, 401)
    cookie = (await post('login', { password })).headers.get('set-cookie').split(';')[0]
    assert.equal((await post('tournaments', { id: a, title: ' ' })).status, 400)
    assert.equal((await post('tournaments', first)).status, 201)
    assert.equal((await post('tournaments', first)).status, 200)
    assert.equal((await post('tournaments', { id: b, title: ' PRACTICE ' })).status, 409)
    assert.equal((await post('tournaments', { id: b, title: 'Winter' })).status, 201)
    assert.deepEqual((await read(from(a))).state, { ...blank(), title: 'Practice' })
    assert.equal((await read()).cups.length, 3)
    assert.equal((await fetch(url + from(uid()))).status, 404)
    const received = { main: [], [a]: [], [b]: [] }
    for (const cup of Object.keys(received)) {
      const s = io(new URL(url).origin, { forceNew: true, transports: ['websocket'], auth: { cup } })
      sockets.push(s)
      s.on('change', (p) => received[cup].push(p.cup))
      await once(s, 'revision')
    }
    const key = uid()
    const edit = (cup, revision, command, k = uid(), path = cup) =>
      post('command?cup=' + path, { cup, revision, command, key: k })
    const team = { op: 'team', team: main.teams[0] }
    assert.equal((await edit(a, 0, team, key, b)).status, 409)
    assert.equal((await edit(a, 0, team, key, 'main')).status, 409)
    assert.equal((await edit(a, 0, { op: 'title', title: 'Winter' })).status, 409)
    assert.equal((await edit(a, 0, team, key)).status, 200)
    assert.equal((await (await edit(a, 0, team, key)).json()).duplicate, true)
    const other = structuredClone(team)
    other.team.players[0].name = 'Winter captain'
    assert.equal((await edit(b, 0, other, key)).status, 200)
    assert.equal((await edit(a, 1, { op: 'team', team: main.teams[1] })).status, 200)
    const { events, video, ...fixture } = main.matches[0]
    assert.equal((await edit(a, 2, { op: 'fixture', fixture })).status, 200)
    const ball = (event) => ({ op: 'event', event, id: fixture.id })
    assert.equal((await edit(a, 3, ball(events[0]))).status, 200)
    assert.equal((await edit(a, 4, ball(dot(6)))).status, 200)
    assert.equal((await edit(b, 1, ball(dot(4)))).status, 422)
    const saved = await read('export?cup=' + a)
    assert.equal(score(saved, saved.matches[0]).i.runs, 6)
    assert.deepEqual((await read()).state, main)
    assert.deepEqual((await read(from(a))).state, saved)
    assert.equal((await read(from(b))).state.teams[0].players[0].name, 'Winter captain')
    assert.notEqual(saved.teams[0].players[0].name, 'Winter captain')
    await Promise.all(sockets.map((s) => s.timeout(2000).emitWithAck('latency')))
    assert.deepEqual(received, { main: [], [a]: Array(5).fill(a), [b]: [b] })
    sockets.forEach((s) => s.disconnect())
    await app.close()
    app = await service({ ...config, seed: false })
    await listen()
    assert.deepEqual((await read()).state, main)
    assert.deepEqual((await read(from(a))).state, saved)
    assert.equal((await read(from(b))).state.revision, 1)
    assert.equal((await read()).cups.length, 3)
  },
)
