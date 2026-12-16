import test from 'node:test'
import assert from 'node:assert/strict'
import { tournament, stats, outs } from '../shared/schema.js'
import {
  blank,
  apply,
  dot,
  get,
  score,
  play,
  metrics,
  career,
  youtubeID,
  rate,
  ov,
} from '../shared/engine.js'
import { demo } from '../shared/demo.js'
const sample = demo()
const teams = sample.teams
function first(bat = 'DT') {
  const ids = (tm) =>
    get(teams, tm)
      .players.slice(0, 11)
      .map((x) => x.id)
  return {
    type: 'start',
    bat,
    xiA: ids('DT'),
    xiB: ids('RE'),
    on: bat + 0,
    off: bat + 1,
    bowler: bat === 'DT' ? 'RE8' : 'DT8',
  }
}
function base(overs = 2) {
  return {
    ...blank(),
    teams: structuredClone(teams),
    matches: [{ ...sample.matches[0], overs, events: [first()] }],
  }
}
function inning(overs) {
  const t = base(overs)
  return score(t, t.matches[0]).i
}
const wide = (runs = 0) => ({ ...dot(), extra: 'wd', runs })
const nb = (n) => ({ ...dot(n), extra: 'nb' })
const wicket = (i, extra = {}) => ({
  ...dot(),
  out: 'Bowled',
  victim: i.on,
  next: i.wickets < 9 ? 'DT' + (i.wickets + 2) : null,
  ...extra,
})
const dots = (n) => Array.from({ length: n }, () => dot())
test('sample replays to 142/4 after 16.3 chasing 170', () => {
  tournament.parse(sample)
  const { i } = score(sample, sample.matches[0])
  assert.deepEqual(
    [i.runs, i.wickets, ov(i.legal), i.target, rate(i.runs, i.legal), rate(28, 21)],
    [142, 4, '16.3', 170, '8.61', '8.00'],
  )
})
test('odd strike and over rotation cancel out on last-ball single', () => {
  const i = inning()
  for (const e of [...dots(5), dot(1)]) play(i, e)
  assert.equal(i.on, 'DT0')
  assert.equal(i.needBowler, true)
  assert.throws(() => play(i, dot()), /bowler/)
  assert.throws(() => play(i, { type: 'bowler', bowler: 'RE8' }))
  play(i, { type: 'bowler', bowler: 'RE7' })
  play(i, { type: 'swap' })
  assert.equal(i.on, 'DT1')
})
test('free hit persists after wides and repeated no balls, ends on a legal ball', () => {
  const i = inning()
  play(i, nb(4))
  play(i, wide())
  play(i, nb(1))
  assert.equal(i.free, true)
  assert.throws(() => play(i, wicket(i)), /dismissal/)
  play(i, dot())
  assert.deepEqual(
    [i.runs, i.legal, i.free, i.on, i.batters[0].balls, i.bowlers[0].conceded],
    [8, 1, false, 'DT1', 2, 8],
  )
})
test('wide running and no ball with leg byes are split correctly', () => {
  const i = inning()
  play(i, wide(1))
  assert.equal(i.on, 'DT1')
  play(i, { ...nb(0), extra: 'nb+lb', runs: 2 })
  assert.deepEqual(i.extras, { wd: 2, nb: 1, lb: 2, b: 0 })
  assert.equal(i.runs, 5)
  assert.equal(i.bowlers[0].conceded, 3)
  assert.equal(i.legal, 0)
})
test('byes and leg byes count as legal deliveries and preserve bowler maiden', () => {
  const i = inning()
  for (const e of [{ ...dot(), extra: 'b', runs: 2 }, { ...dot(), extra: 'lb', runs: 1 }, ...dots(4)])
    play(i, e)
  assert.deepEqual([i.runs, i.bowlers[0].maidens, i.bowlers[0].conceded, i.legal], [3, 1, 0, 6])
})
for (const out of outs)
  test(out + ' dismissal, credit, entrant and fall of wicket', () => {
    const i = inning(),
      fielder = ['Caught', 'Stumped', 'Run Out'].includes(out) ? 'RE4' : null
    play(i, wicket(i, { out, fielder }))
    assert.equal(i.wickets, 1)
    assert.equal(i.bowlers[0].wickets, +(out !== 'Run Out'))
    assert.equal(i.fow[0].victim, 'DT0')
    assert.equal(i.on, 'DT2')
    assert.deepEqual(i.history[0].bursts, ['WICKET'])
  })
test('run out at non-striker end on free hit can include crossing', () => {
  const i = inning()
  play(i, nb(0))
  play(i, wicket(i, { out: 'Run Out', victim: i.off, fielder: 'RE1', crossed: true }))
  assert.equal(i.on, 'DT2')
  assert.equal(i.off, 'DT0')
})
test('stumping on a wide, no bowled on a no ball, check incoming batter', () => {
  const i = inning()
  assert.throws(() => play(i, wicket(i, { extra: 'nb' })))
  assert.throws(() => play(i, wicket(i, { next: 'DT1' })))
  play(i, wicket(i, { out: 'Stumped', fielder: 'RE4', extra: 'wd' }))
  assert.equal(i.legal, 0)
  assert.equal(i.runs, 1)
  assert.equal(i.bowlers[0].wickets, 1)
})
test('hat-trick carries across bowler overs but run out breaks it', () => {
  for (const interrupted of [false, true]) {
    const i = inning(3)
    for (const e of dots(4)) play(i, e)
    play(i, wicket(i))
    play(i, wicket(i, interrupted ? { out: 'Run Out', fielder: 'RE1' } : {}))
    play(i, { type: 'bowler', bowler: 'RE7' })
    for (const e of dots(6)) play(i, e)
    play(i, { type: 'bowler', bowler: 'RE8' })
    play(i, wicket(i))
    assert.equal(i.history.at(-1).bursts.includes('HAT-TRICK'), !interrupted)
  }
})
test('boundary and milestones fire once on crossing 50 and 100', () => {
  const i = inning()
  for (let j = 0; j < 17; j++) play(i, nb(6))
  assert.equal(i.history.filter((h) => h.bursts.includes('HALF-CENTURY')).length, 1)
  assert.deepEqual(i.history.at(-1).bursts, ['SIX', 'CENTURY'])
})
test('last-ball dismissal closes innings without incoming batter', () => {
  const i = inning(1)
  for (const e of dots(5)) play(i, e)
  play(i, wicket(i, { next: null }))
  assert.equal(i.closed, true)
  assert.throws(() => play(i, dot()))
})
test('tie gives a point each and undo reopens result and erases stats', () => {
  let t = base(1)
  t.matches[0].events.push(...dots(6), first('RE'), ...dots(6))
  assert.equal(score(t, t.matches[0]).result, 'Match tied')
  assert.equal(metrics(t).table[0].points, 1)
  for (let j = 0; j < 2; j++) t = apply(t, { op: 'undo', id: t.matches[0].id })
  assert.equal(metrics(t).table[0].points, 0)
  assert.equal(score(t, t.matches[0]).i.legal, 4)
})
test('all out uses full quota, chase uses actual balls and aggregates before rounding', () => {
  const t = base(3),
    m = t.matches[0],
    i = inning(3)
  for (let j = 0; j < 10; j++) {
    if (i.needBowler) {
      const e = { type: 'bowler', bowler: 'RE9' }
      m.events.push(e)
      play(i, e)
    }
    const e = wicket(i)
    play(i, e)
    m.events.push(e)
  }
  m.events.push(first('RE'), dot(1))
  const result = score(t, m)
  assert.equal(result.result, 'Royal Eagles won by 10 wickets')
  const table = metrics(t).table,
    a = get(table, 'RE'),
    b = get(table, 'DT')
  assert.deepEqual([a.ba, a.bf, a.nrr, b.nrr], [18, 1, 6, -6])
  const m2 = base(1).matches[0]
  m2.events.push(dot(6), ...dots(5), first('RE'), dot(2), ...dots(5))
  t.matches.push({ ...m2, id: 'second' })
  const row = get(metrics(t).table, 'RE')
  assert.ok(Math.abs(row.nrr - 6 * (3 / 7 - 6 / 24)) < 1e-8)
})
test('winning penalty ends chase before extra bat runs, no infinite NRR', () => {
  const t = base(1),
    m = t.matches[0]
  m.events.push(...dots(6), first('RE'), nb(4))
  assert.throws(() => score(t, m))
  m.events.pop()
  m.events.push(wide())
  assert.equal(score(t, m).done, true)
  assert.equal(metrics(t).table[0].nrr, null)
})
test('career totals are grouped by stable player IDs', () => {
  const p = metrics(sample).players
  p.forEach((x) => stats.parse(x))
  const c = career([p, p])
  assert.equal(c.length, p.length)
  assert.equal(c[0].runs, p[0].runs * 2)
})
for (const n of [7, 8])
  test('balanced ' + n + '-team draw with persistent manual override', () => {
    const start = { ...blank(), teams: teams.slice(0, n) }
    const c = { op: 'draw', overs: 10, when: '2027-01-10T10:00', venue: 'Village ground' }
    const t = apply(start, c)
    tournament.parse(t)
    assert.equal(t.matches.length, Math.floor(n / 2))
    assert.equal(
      new Set(t.matches.flatMap((m) => [m.a, m.b]).concat(t.draw.bye ? [t.draw.bye] : [])).size,
      n,
    )
    assert.throws(() => apply(t, c))
    const { events, video, ...fixture } = t.matches[0]
    const t2 = apply(t, { op: 'fixture', fixture: { ...fixture, b: t.matches[1].a } })
    assert.deepEqual(t.draw, t2.draw)
    assert.equal(t2.matches[0].b, t.matches[1].a)
  })
test('start requires a unique XI and locked roster', () => {
  const t = base(),
    m = t.matches[0]
  assert.throws(() => apply(t, { op: 'team', team: t.teams[0] }))
  m.events[0].xiB[4] = 'RE11'
  assert.throws(() => score(t, m), /captain/)
})
test('YouTube IDs, shortened links, live and watch URLs only', () => {
  for (const prefix of [
    '',
    'https://youtube.com/watch?v=',
    'https://youtu.be/',
    'https://www.youtube.com/live/',
  ])
    assert.equal(youtubeID(prefix + 'Aa1234567_-'), 'Aa1234567_-')
  for (const url of [
    'https://youtube.com.evil.org/live/Aa1234567_-',
    'rtmp://test',
    'https://youtu.be/',
    'abcdef',
  ])
    assert.equal(youtubeID(url), '')
})
