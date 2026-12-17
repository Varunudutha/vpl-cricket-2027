import { autoCrests, nextCrest } from './mascots.js'
import { command, outs } from './schema.js'
export const uid = () => crypto.randomUUID()
export const blank = () => ({
  title: 'Village Premier League',
  revision: 0,
  demo: false,
  teams: [],
  matches: [],
  draw: null,
})
export const dot = (bat = 0) => ({
  type: 'ball',
  bat,
  extra: '',
  runs: 0,
  out: '',
  victim: null,
  fielder: null,
  next: null,
  crossed: false,
  boundary: [4, 6].includes(bat),
})
export const ov = (n) => Math.floor(n / 6) + '.' + (n % 6)
export const rate = (runs, balls, base = 6) => (balls ? ((runs * base) / balls).toFixed(2) : '–')
export const get = (list, id) => list.find((t) => t.id === id)
export const person = (t, id) => get(t.players, id)?.name || '–'
export const isNB = (e) => e.extra.startsWith('nb')
export const penalty = (e) => +(e.extra === 'wd' || isNB(e))
export const legal = (e) => !penalty(e)
export const total = (e) => e.bat + e.runs + penalty(e)
export const check = (value, msg) => {
  if (!value) throw Error(msg)
}
export function youtubeID(s) {
  const re = /^[\w-]{11}$/
  if (re.test(s.trim())) return s.trim()
  try {
    const u = new URL(s.trim())
    if (!['https:', 'http:'].includes(u.protocol)) return ''
    const host = u.hostname.replace(/^(www|m|music)\./, '')
    let key = ''
    const [, route, id] = u.pathname.split('/')
    if (host === 'youtu.be') key = route
    if (['youtube.com', 'youtube-nocookie.com'].includes(host))
      key =
        route === 'watch' ? u.searchParams.get('v') : ['live', 'embed', 'shorts'].includes(route) ? id : ''
    return key && re.test(key) ? key : ''
  } catch {
    return ''
  }
}
export function possible(i, e) {
  if (i.free || isNB(e)) return ['Run Out']
  if (e.extra === 'wd') return ['Run Out', 'Stumped', 'Hit Wicket']
  if (e.bat || e.runs || e.extra) return ['Run Out']
  return outs
}
export const fieldRequired = (k) => ['Caught', 'Stumped', 'Run Out'].includes(k)
export function incoming(i, e) {
  return (
    !!e.out && i.wickets < 9 && i.legal + +legal(e) < i.limit && (!i.target || i.runs + total(e) < i.target)
  )
}
export function openInnings(state, m, s, bat, field, prev) {
  const { on, off, bowler } = s
  const squad = (t) => {
    const xi = t.id === m.a ? s.xiA : s.xiB
    check(
      xi.every((id) => get(t.players, id)) && xi.includes(t.captain) && xi.includes(t.keeper),
      'Select 11 players including the captain and keeper.',
    )
    return xi
  }
  const batXI = squad(bat),
    fieldXI = squad(field)
  if (prev)
    check(
      [...batXI].every((id) => prev.fieldXI.includes(id)) &&
        [...fieldXI].every((id) => prev.batXI.includes(id)),
      'The playing XI is locked after the first innings.',
    )
  check(
    batXI.includes(on) && batXI.includes(off) && on !== off && fieldXI.includes(bowler),
    'Select two different openers and a bowler from the playing XI.',
  )
  return {
    bat,
    field,
    batXI,
    fieldXI,
    on,
    off,
    bowler,
    runs: 0,
    legal: 0,
    wickets: 0,
    limit: m.overs * 6,
    target: prev ? prev.runs + 1 : 0,
    free: false,
    closed: false,
    needBowler: false,
    batters: [newBatter(on), newBatter(off)],
    bowlers: [newBowler(bowler)],
    extras: { wd: 0, nb: 0, b: 0, lb: 0 },
    fow: [],
    history: [],
    overs: [],
    part: { runs: 0, balls: 0 },
  }
}
const newBatter = (id) => ({ id, runs: 0, balls: 0, fours: 0, sixes: 0, dismissal: '', out: false })
const newBowler = (id) => ({ id, legal: 0, conceded: 0, maidens: 0, wickets: 0, dots: 0, streak: 0 })
const swap = (i) => {
  ;[i.on, i.off] = [i.off, i.on]
}
export function play(i, e) {
  check(i && !i.closed, 'Start the innings first.')
  if (e.type === 'swap') {
    swap(i)
    return
  }
  if (e.type === 'bowler') {
    check(
      i.needBowler && i.fieldXI.includes(e.bowler) && e.bowler !== i.bowler,
      'Choose a different bowler for the new over.',
    )
    i.bowler = e.bowler
    i.needBowler = false
    if (!get(i.bowlers, i.bowler)) i.bowlers.push(newBowler(i.bowler))
    return
  }
  check(!i.needBowler, 'Select the next bowler.')
  const { extra, bat, runs, out, victim, next, fielder, boundary } = e
  const wd = extra === 'wd',
    nb = isNB(e),
    valid = legal(e),
    sum = total(e),
    runout = out === 'Run Out'
  const bye = extra.endsWith('b') && extra !== 'nb'
  check(!bat || ['', 'nb'].includes(extra), 'Bat runs conflict with the extra.')
  check(!runs || wd || bye, 'Select an extra for these runs.')
  check(!bye || runs > 0, 'Enter at least one bye.')
  check(
    !boundary || ([4, 6].includes(bat) && !out),
    'Only fours and sixes off the bat count as boundaries.',
  )
  check(!e.crossed || runout, 'Only a run out allows crossing.')
  if (i.target) {
    const left = i.target - i.runs
    check(!out || sum < left, 'A wicket cannot follow the winning run.')
    check(!(penalty(e) >= left && sum > 1), 'The penalty alone wins this match.')
    check(
      sum <= left || boundary || (!bat && runs === 4 && extra),
      'Record only completed runs up to the win, or a boundary.',
    )
  }
  if (out) {
    check(possible(i, e).includes(out), 'Invalid dismissal for this delivery or free hit.')
    check(victim === i.on || (runout && victim === i.off), 'Select the dismissed batter.')
    check(fieldRequired(out) ? i.fieldXI.includes(fielder) : !fielder, 'Check the fielder.')
    check(
      incoming(i, e) ? i.batXI.includes(next) && !get(i.batters, next) : !next,
      'Choose an unused incoming batter only if play continues.',
    )
  } else check(!victim && !fielder && !next, 'Unexpected dismissal details.')
  const striker = i.on,
    b = get(i.batters, i.on),
    p = get(i.bowlers, i.bowler),
    k = Math.floor(i.legal / 6)
  const o = (i.overs[k] ??= { runs: 0, cost: 0, balls: [], wickets: 0 })
  const mark = k + '.' + ((i.legal % 6) + 1),
    bursts = []
  const prior = b.runs
  b.runs += bat
  if (!wd) b.balls++
  if (boundary) {
    bat === 4 ? b.fours++ : b.sixes++
    bursts.push(bat === 4 ? 'FOUR' : 'SIX')
  }
  if (prior < 50 && b.runs >= 50) bursts.push('HALF-CENTURY')
  if (prior < 100 && b.runs >= 100) bursts.push('CENTURY')
  const cost = bat + penalty(e) + (wd ? runs : 0)
  p.conceded += cost
  o.cost += cost
  i.runs += sum
  o.runs += sum
  i.part.runs += sum
  if (wd) i.extras.wd += 1 + runs
  if (nb) i.extras.nb++
  if (bye) i.extras[extra.endsWith('lb') ? 'lb' : 'b'] += runs
  if (valid) {
    i.legal++
    p.legal++
    i.part.balls++
    if (!sum) p.dots++
    if (i.legal % 6 === 0 && o.cost === 0) p.maidens++
  }
  const free = i.free
  i.free = nb || (free && !valid)
  if (((bat + runs) % 2 === 1) !== e.crossed) swap(i)
  p.streak = out && !runout ? p.streak + 1 : 0
  let dismissal = ''
  if (out) {
    bursts.push('WICKET')
    i.wickets++
    o.wickets++
    if (!runout) p.wickets++
    if (p.streak === 3) bursts.push('HAT-TRICK')
    const f = person(i.field, fielder),
      pn = person(i.field, p.id)
    dismissal = {
      Bowled: 'b ' + pn,
      LBW: 'lbw b ' + pn,
      Caught: fielder === p.id ? 'c & b ' + pn : 'c ' + f + ' b ' + pn,
      Stumped: 'st ' + f + ' b ' + pn,
      'Hit Wicket': 'hit wicket b ' + pn,
      'Run Out': 'run out (' + f + ')',
    }[out]
    Object.assign(get(i.batters, victim), { out: true, dismissal })
    i.fow.push({ victim, score: i.runs, at: ov(i.legal) })
    i.part = { runs: 0, balls: 0 }
    if (next) i.batters.push(newBatter(next))
    if (i.on === victim) i.on = next
    else i.off = next
  }
  i.closed = i.wickets >= 10 || i.legal === i.limit || (!!i.target && i.runs >= i.target)
  if (valid && i.legal % 6 === 0 && !i.closed) {
    swap(i)
    i.needBowler = true
  }
  const label = out
    ? 'W'
    : wd
      ? 'WD' + (runs || '')
      : nb
        ? 'NB' + (bat + runs || '')
        : extra
          ? runs + extra.toUpperCase()
          : String(bat)
  const record = {
    ...e,
    striker,
    bowler: p.id,
    mark,
    label,
    sum,
    score: i.runs,
    wickets: i.wickets,
    bursts,
    free,
    dismissal,
  }
  o.balls.push(record)
  i.history.push(record)
}
export function score(t, m) {
  const innings = []
  for (const e of m.events) {
    const prev = innings.at(-1)
    if (e.type === 'start') {
      check(
        !prev || (prev.closed && innings.length === 1 && e.bat === prev.field.id),
        'Check the batting team and innings.',
      )
      check([m.a, m.b].includes(e.bat), 'Team missing.')
      innings.push(openInnings(t, m, e, get(t.teams, e.bat), get(t.teams, e.bat === m.a ? m.b : m.a), prev))
    } else play(prev, e)
  }
  const i = innings.at(-1),
    done = innings.length === 2 && i.closed
  const status = !i ? 'Scheduled' : done ? 'Complete' : i.closed ? 'Innings break' : 'Live'
  const winner = done ? (i.runs >= i.target ? i.bat : i.runs === i.target - 1 ? null : i.field) : null
  const margin = done ? (winner ? (winner === i.bat ? 10 - i.wickets : innings[0].runs - i.runs) : 0) : 0
  const result = done
    ? winner
      ? winner.name +
        ' won by ' +
        margin +
        ' ' +
        (winner === i.bat ? 'wicket' : 'run') +
        (margin === 1 ? '' : 's')
      : 'Match tied'
    : ''
  return { innings, i, done, winner, status, result }
}
// Fisher-Yates with rejection sampling keeps every draw equally likely.
export function shuffle(ids) {
  const list = [...ids]
  for (let n = list.length; n > 1; n--) {
    let rand
    do {
      rand = crypto.getRandomValues(new Uint32Array(1))[0]
    } while (rand >= 2 ** 32 - (2 ** 32 % n))
    const x = rand % n
    ;[list[x], list[n - 1]] = [list[n - 1], list[x]]
  }
  return list
}
// Scorecards resolve player IDs against the current squad. Never drop a past or current XI.
export function protectedPlayers(t, id) {
  const ids = new Set()
  for (const m of t.matches) {
    if (m.a !== id && m.b !== id) continue
    for (const event of m.events) {
      if (event.type === 'start') for (const player of event[m.a === id ? 'xiA' : 'xiB']) ids.add(player)
    }
  }
  return ids
}
export function apply(source, input) {
  const validation = command.safeParse(input)
  if (!validation.success) {
    const issue = validation.error.issues[0]
    throw Error(issue.path.join(' · ') + ' — ' + issue.message)
  }
  const c = validation.data,
    t = structuredClone(source),
    m = get(t.matches, c.id)
  const teamExists = (id) => !!get(t.teams, id)
  const hasPlayed = (id) => t.matches.some((x) => x.events.length && [x.a, x.b].includes(id))
  if (!['league', 'title', 'video'].includes(c.op)) delete t.leagueClosed
  switch (c.op) {
    case 'league':
      if (c.closed) {
        check(
          leagueLeader(t),
          'Finish all league games with a clear leader before confirming the champion.',
        )
        t.leagueClosed = true
      } else delete t.leagueClosed
      break
    case 'title':
      t.title = c.title
      break
    case 'team': {
      const obj = c.team
      const rest = t.teams.filter((x) => x.id !== obj.id)
      check(!hasPlayed(obj.id), 'The squad is locked once a match starts.')
      check(rest.length < 8, 'Up to eight teams.')
      check(
        !rest.some((x) => x.code === obj.code || x.name.toLowerCase() === obj.name.toLowerCase()),
        'Team name and abbreviation must be unique.',
      )
      check(
        !rest.some((x) => x.players.some((p) => get(obj.players, p.id))),
        'This player ID is in another team.',
      )
      const auto = autoCrests(t.teams)
      if (!obj.logo) obj.logo = nextCrest(t.teams, obj)
      check(
        !rest.some((x) => (auto.get(x.id) || x.logo) === obj.logo),
        'Another team uses this crest. Choose automatic or upload a different logo.',
      )
      if (teamExists(obj.id)) Object.assign(get(t.teams, obj.id), obj)
      else t.teams.push(obj)
      break
    }
    case 'removeReserve': {
      const team = get(t.teams, c.id)
      check(team && get(team.players, c.player), 'No such player in this squad.')
      check(!protectedPlayers(t, c.id).has(c.player), 'This player is part of a recorded playing XI.')
      check(![team.captain, team.keeper].includes(c.player), 'Choose a new captain or keeper first.')
      check(team.players.length > 11, 'The squad must have at least 11 players.')
      team.players = team.players.filter((p) => p.id !== c.player)
      break
    }
    case 'removeTeam': {
      check(teamExists(c.id), 'No such team.')
      const linked = t.matches.filter((match) => match.a === c.id || match.b === c.id)
      check(
        !linked.some((match) => match.events.length),
        'This team is protected by an active or completed match.',
      )
      const approved = c.fixtures || []
      check(
        linked.length === approved.length && linked.every((match) => approved.includes(match.id)),
        'Review the linked fixtures before deleting this team.',
      )
      if (t.draw?.order.includes(c.id)) {
        // A legacy draw references this team. Keep every other fixture and its history.
        t.draw = null
      }
      t.matches = t.matches.filter((match) => !approved.includes(match.id))
      t.teams = t.teams.filter((x) => x.id !== c.id)
      break
    }
    case 'fixture': {
      const f = c.fixture,
        old = get(t.matches, f.id)
      check(teamExists(f.a) && teamExists(f.b) && f.a !== f.b, 'Choose two different registered teams.')
      if (old) {
        check(!old.events.length, 'Cannot edit a started fixture.')
        Object.assign(old, f)
      } else t.matches.push({ ...f, events: [], video: { on: false, youtube: '' } })
      break
    }
    case 'cancel':
      check(m && !m.events.length, 'Only unstarted fixtures may be removed.')
      t.matches = t.matches.filter((x) => x.id !== c.id)
      break
    case 'draw': {
      check(t.teams.length >= 7 && !t.draw, 'A single draw needs seven or eight teams.')
      check(!t.matches.some((x) => x.stage === 'Quarterfinal'), 'Remove existing quarterfinals first.')
      const order = shuffle(t.teams.map((x) => x.id)),
        matches = []
      for (let j = 0; j < order.length - 1; j += 2) {
        const id = uid()
        matches.push(id)
        t.matches.push({
          id,
          a: order[j],
          b: order[j + 1],
          when: c.when,
          venue: c.venue,
          stage: 'Quarterfinal',
          overs: c.overs,
          events: [],
          video: { on: false, youtube: '' },
        })
      }
      t.draw = { order, matches, bye: order.length === 7 ? order.at(-1) : null, at: Date.now() }
      break
    }
    case 'event':
      check(m, 'No fixture found.')
      m.events.push(c.event)
      score(t, m)
      break
    case 'undo':
      check(m?.events.length, 'No action to undo.')
      m.events.pop()
      break
    case 'video':
      check(m && (!c.video.on || c.video.youtube), 'Enter a valid YouTube video ID or link.')
      m.video = c.video
      break
    case 'clearDemo':
      check(t.demo, 'No sample data to clear.')
      Object.assign(t, blank())
      break
  }
  t.revision = source.revision + 1
  return t
}
export function statLine(player, team) {
  return {
    player,
    team,
    matches: 0,
    innings: 0,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    outs: 0,
    legal: 0,
    conceded: 0,
    maidens: 0,
    wickets: 0,
    catches: 0,
    stumpings: 0,
    runOuts: 0,
    mvp: 0,
  }
}
export function career(seasons) {
  const aggregate = new Map()
  for (const season of seasons)
    for (const line of season) {
      const record = aggregate.get(line.player) || statLine(line.player, line.team)
      for (const key in record) if (typeof record[key] === 'number') record[key] += line[key]
      record.team = line.team
      aggregate.set(record.player, record)
    }
  return [...aggregate.values()]
}
export function metrics(t, scored = t.matches.map((m) => score(t, m))) {
  const table = t.teams.map((team) => ({
    team,
    id: team.id,
    played: 0,
    won: 0,
    lost: 0,
    tied: 0,
    points: 0,
    rf: 0,
    bf: 0,
    ra: 0,
    ba: 0,
  }))
  const players = t.teams.flatMap((x) => x.players.map((p) => statLine(p.id, x.id)))
  const line = (id) => players.find((p) => p.player === id)
  for (const { innings, done, winner } of scored) {
    if (!innings.length) continue
    for (const id of [...innings[0].batXI, ...innings[0].fieldXI]) line(id).matches++
    for (const i of innings) {
      for (const b of i.batters) {
        const s = line(b.id)
        s.innings++
        s.outs += +b.out
        for (const k of ['runs', 'balls', 'fours', 'sixes']) s[k] += b[k]
      }
      for (const p of i.bowlers)
        for (const k of ['legal', 'conceded', 'maidens', 'wickets']) line(p.id)[k] += p[k]
      for (const h of i.history)
        if (h.fielder)
          line(h.fielder)[h.out === 'Run Out' ? 'runOuts' : h.out === 'Caught' ? 'catches' : 'stumpings']++
      if (!done) continue
      const a = get(table, i.bat.id),
        b = get(table, i.field.id)
      const balls = i.wickets === 10 ? i.limit : i.legal
      a.played++
      if (!winner) {
        a.tied++
        a.points++
      } else if (winner.id === a.id) {
        a.won++
        a.points += 2
      } else a.lost++
      a.rf += i.runs
      a.bf += balls
      b.ra += i.runs
      b.ba += balls
    }
  }
  for (const x of table) x.nrr = x.bf && x.ba ? 6 * (x.rf / x.bf - x.ra / x.ba) : null
  for (const p of players) p.mvp = p.runs + 25 * p.wickets + 10 * (p.catches + p.runOuts + p.stumpings)
  return { table: table.sort((a, b) => b.points - a.points || (b.nrr ?? 0) - (a.nrr ?? 0)), players }
}

export function leagueLeader(t, scores = t.matches.map((m) => score(t, m))) {
  if (!t.matches.length || t.matches.some((m) => m.stage !== 'League') || scores.some((s) => !s.done))
    return null
  const { table } = metrics(t, scores)
  const [a, b] = table
  if (!b || table.some((row) => !row.played)) return null
  if (a.points === b.points && Math.abs((a.nrr ?? 0) - (b.nrr ?? 0)) < 1e-9) return null
  return a
}
