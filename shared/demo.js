import { blank, dot, play, score } from './engine.js'
const list = [
  ['Deccan Tigers', 'DT', 'East Colony', '#ffab28', 'tiger'],
  ['Royal Eagles', 'RE', 'Fort Road', '#ad8bff', 'eagle'],
  ['Hilltop Kings', 'HK', 'Hill Road', '#23c9bf', ''],
  ['Lake Warriors', 'LW', 'Tank Bund', '#3393ff', ''],
  ['Rising Stars', 'RS', 'Main Road', '#fb678e', ''],
  ['United Lions', 'UL', 'South Colony', '#ff9651', ''],
  ['Temple Titans', 'TT', 'Temple Street', '#6f91ff', ''],
  ['Greenfield XI', 'GXI', 'Market Road', '#73d792', ''],
]
const names =
  'Arjun Kiran Rohit Nikhil Varun Sai Pranav Srikanth Ravi Vijay Sunil Surya Manish Chandu Karthik Abhi Ajay Naveen Vinay Rahul Suresh Prasad Akhil Rakesh'.split(
    ' ',
  )
const surnames = 'Reddy Kumar Naidu Rao Yadav Sharma Goud Patel Babu Teja Varma Chary'.split(' ')
function squad([name, code, ward, color, logo], n) {
  const players = Array.from({ length: 12 }, (_, j) => ({
    id: code + j,
    name: names[(j + 12 * n + n * 3) % 24] + ' ' + surnames[(j + 5 * n) % 12],
    role: j < 4 ? 'Batter' : j === 4 ? 'WK' : j < 8 ? 'All-Rounder' : 'Bowler',
  }))
  return { name, code, id: code, ward, color, logo, players, captain: code + 0, keeper: code + 4 }
}
function match(t, a, b, id, day, overs = 20) {
  return {
    a: t.teams[a].id,
    b: t.teams[b].id,
    id,
    overs,
    stage: 'League',
    venue: 'Village Cricket Ground',
    when: '2027-01-' + day + 'T16:00',
    video: { on: false, youtube: '' },
    events: [],
  }
}
function innings(t, m, bat, runs, balls, wickets, last = []) {
  const field = bat === m.a ? m.b : m.a
  const xi = (id) => Array.from({ length: 11 }, (_, k) => id + k)
  m.events.push({
    type: 'start',
    bat,
    xiA: xi(m.a),
    xiB: xi(m.b),
    on: bat + 0,
    off: bat + 1,
    bowler: field + 8,
  })
  const i = score(t, m).i
  const seq = Array.from({ length: balls - last.length }, (_, k) => (wickets.includes(k) ? 'W' : 0))
  let seed = runs * 317,
    remaining = runs - last.reduce((s, v) => s + v, 0)
  const rand = () => {
    seed = (seed * 48271) % 2147483647
    return seed / 2147483647
  }
  for (const ix of seq
    .map((_, ix) => ix)
    .sort((a, b) => ((a * 71) % seq.length) - ((b * 71) % seq.length))) {
    if (seq[ix] === 'W') continue
    const r = rand()
    const n = r < 0.09 ? 6 : r < 0.24 ? 4 : r < 0.4 ? 2 : r < 0.74 ? 1 : 0
    if (n <= remaining) {
      seq[ix] = n
      remaining -= n
    }
  }
  for (const n of [4, 2, 1])
    for (let k = 0; k < seq.length && remaining >= n; k++)
      if (seq[k] === 0) {
        seq[k] = n
        remaining -= n
      }
  for (const x of [...seq, ...last]) {
    if (i.needBowler) {
      const e = { type: 'bowler', bowler: field + [8, 9, 10, 6, 7][(i.legal / 6) % 5] }
      play(i, e)
      m.events.push(e)
    }
    const e =
      x === 'W'
        ? { ...dot(), out: 'Caught', victim: i.on, fielder: field + 4, next: bat + (i.wickets + 2) }
        : dot(x)
    play(i, e)
    m.events.push(e)
  }
}
export function demo() {
  const t = { ...blank(), teams: list.map(squad), demo: true }
  const m = match(t, 0, 1, 'tigers-eagles', '10')
  innings(t, m, m.b, 169, 120, [13, 29, 44, 78, 94, 116])
  innings(t, m, m.a, 142, 99, [9, 31, 52, 75], [1, 4, 0, 6, 1, 2, 4, 1, 0])
  t.matches.push(m)
  for (const [j, a, b] of [
    [1, 2, 0],
    [2, 1, 3],
    [3, 4, 5],
    [4, 6, 7],
  ]) {
    const f = match(t, a, b, 'league-' + j, '0' + (4 + j))
    innings(t, f, f.a, 145 + j * 6, 120, [16, 37, 62, 106])
    innings(t, f, f.b, j === 1 ? 152 : 138 + j, j === 1 ? 116 : 120, [22, 44, 57, 88, 102], [1])
    t.matches.push(f)
  }
  t.matches.push(
    match(t, 3, 4, 'league-6', '11'),
    match(t, 5, 7, 'league-7', '12'),
    match(t, 6, 2, 'league-8', '13'),
  )
  return t
}
