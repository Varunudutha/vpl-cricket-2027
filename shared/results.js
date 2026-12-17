import { get, leagueLeader, metrics, ov, person } from './engine.js'
function award(t, players, key, title, unit, colour) {
  const high = players.reduce((n, p) => Math.max(n, p[key]), 0)
  const leaders = high ? players.filter((p) => p[key] === high) : []
  const name = (p) => person(get(t.teams, p.team), p.player)
  return {
    title,
    colour,
    names: leaders.length > 2 ? [leaders.length + ' tied leaders'] : leaders.map(name),
    value: high ? high + ' ' + unit : '—',
    team: leaders.length === 1 ? get(t.teams, leaders[0].team).code : '',
  }
}
export function honours(t, scores) {
  const finals = t.matches.filter((m) => m.stage === 'Final').sort((a, b) => a.when.localeCompare(b.when))
  const last = finals.at(-1)
  const rows = t.matches.map((m) => scores[m.id])
  const final = last && scores[last.id]
  if (last && !final.done)
    return { hint: 'The winners poster will be available when the final is complete.' }
  if (last && !final.winner)
    return { hint: 'The final was tied. Schedule a deciding final to name the champions.' }
  const leader = !last && leagueLeader(t, rows)
  if (!last && (!t.leagueClosed || !leader))
    return {
      candidate: leader?.team,
      hint: leader
        ? 'The scorer can confirm the league champions in Setup.'
        : 'Complete a Final or finish the league with a clear leader to unlock the winners poster.',
    }
  const winner = last ? final.winner : leader.team
  const fixture = last || [...t.matches].sort((a, b) => a.when.localeCompare(b.when)).at(-1)
  const runner = last ? final.innings.find((i) => i.bat.id !== winner.id).bat : null
  const { players } = metrics(
    t,
    rows.filter((s) => s.done),
  )
  const details = last
    ? final.innings.map((i) => ({
        team: i.bat,
        stat: i.runs + '/' + i.wickets,
        extra: ov(i.legal) + ' OV',
      }))
    : [
        { team: winner, stat: leader.points + ' PTS', extra: leader.played + ' PLAYED' },
        {
          team: null,
          stat: leader.nrr == null ? '—' : (leader.nrr > 0 ? '+' : '') + leader.nrr.toFixed(3),
          extra: 'NET RUN RATE',
        },
      ]
  const result = last
    ? final.result.slice(winner.name.length + 1)
    : leader.won + ' W  ·  ' + leader.lost + ' L  ·  ' + leader.tied + ' T'
  return {
    winner,
    fixture,
    runner,
    details,
    result,
    league: !last,
    awards: [
      award(t, players, 'runs', 'ORANGE CAP', 'RUNS', '#ffa14b'),
      award(t, players, 'mvp', 'MVP', 'PTS', '#ffdc82'),
      award(t, players, 'wickets', 'PURPLE CAP', 'WKTS', '#c89bff'),
    ],
  }
}
