import React, { useState } from 'react'
import { motion } from 'framer-motion'
import { Trophy } from 'lucide-react'
import { person, get, metrics, ov } from '../shared/engine.js'
import { stages } from '../shared/schema.js'
import { date, Crest, Status, Tabs } from './ui.jsx'
export function Squads({ teams, m }) {
  return (
    <div className="grid md:grid-cols-2 gap-5">
      {teams.map((t) => {
        const xi = m?.events[0]?.[m.a === t.id ? 'xiA' : 'xiB']
        const list = xi
          ? [...xi.map((id) => get(t.players, id)), ...t.players.filter((p) => !xi.includes(p.id))]
          : t.players
        return (
          <section key={t.id} className="card">
            <div className="inset flex items-center gap-3" style={{ borderTop: '3px solid ' + t.color }}>
              <Crest team={t} size={50} />
              <div>
                <h2>{t.name}</h2>
                <small>
                  {t.ward} · {xi ? 'Playing XI & reserves' : list.length + ' players'}
                </small>
              </div>
            </div>
            {list.map((p) => (
              <div key={p.id} className="row squad">
                <span>
                  {p.name} {t.captain === p.id && <b className="gold"> C </b>}
                  {t.keeper === p.id && <b className="aqua"> WK</b>}
                </span>
                <span className="muted">
                  {xi && !xi.includes(p.id) ? 'Reserve · ' : ''}
                  {p.role}
                </span>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
export function DrawResults({ t, animate = false }) {
  const d = t.draw
  if (!d) return <p className="help">The Chitti draw has not taken place.</p>
  return (
    <section className="stack">
      <h2>Chitti draw</h2>
      {d.matches.map((id, j) => {
        const a = get(t.teams, d.order[2 * j]),
          b = get(t.teams, d.order[2 * j + 1])
        return (
          <motion.div
            key={id}
            className="drawrow card"
            initial={animate ? { scale: 0.8, opacity: 0 } : false}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: j * 0.75 }}
          >
            <small>QF {j + 1}</small>
            <span>{a.name}</span>
            <Crest team={a} />
            <i>vs</i>
            <Crest team={b} />
            <span>{b.name}</span>
          </motion.div>
        )
      })}
      {d.bye && <b className="gold">Bye to semifinal · {get(t.teams, d.bye).name}</b>}
      <small>Original draw · The fixture list reflects any changes by the organiser.</small>
    </section>
  )
}
export function MatchTile({ t, m, s, open }) {
  return (
    <button className="card inset tile stack" onClick={() => open(m.id)}>
      <div className="row">
        <strong>
          {m.stage} · T{m.overs}
        </strong>
        <Status status={s.status} />
      </div>
      {[m.a, m.b].map((id) => {
        const team = get(t.teams, id),
          i = s.innings.find((v) => v.bat.id === id)
        return (
          <div className="row" key={id}>
            <span className="flex items-center gap-3">
              <Crest team={team} />
              {team.name}
            </span>
            {i && (
              <span>
                {i.runs}/{i.wickets} <i>({ov(i.legal)})</i>
              </span>
            )}
          </div>
        )
      })}
      <small>
        {date(m.when)} IST · {m.venue}
      </small>
      {s.done && <b className="gold">{s.result}</b>}
    </button>
  )
}
export function Fixtures({ t, scores, open }) {
  const [tab, set] = useState('Matches')
  const list = [...t.matches].sort((a, b) => a.when.localeCompare(b.when))
  const tile = (m) => <MatchTile key={m.id} t={t} open={open} m={m} s={scores[m.id]} />
  return (
    <div className="stack">
      <h1>Fixtures & results</h1>
      <Tabs items={['Matches', 'Bracket', 'Chitti draw']} value={tab} onChange={set} />
      {tab === 'Matches' ? (
        ['Live', 'Innings break', 'Scheduled', 'Complete'].map((label) => {
          const group = list.filter((m) => scores[m.id].status === label)
          return (
            group.length > 0 && (
              <div key={label} className="stack">
                <h2>{label === 'Scheduled' ? 'Upcoming' : label === 'Complete' ? 'Results' : label}</h2>
                <div className="grid gap-4 md:grid-cols-2">{group.map(tile)}</div>
              </div>
            )
          )
        })
      ) : tab === 'Chitti draw' ? (
        <DrawResults t={t} />
      ) : (
        <div className="bracket premium-bracket">
          {stages.slice(1).map((stage, k) => {
            const group = list.filter((m) => m.stage === stage)
            return (
              <div className="round" key={stage}>
                <h2>{stage}</h2>
                <div className="slots">
                  {group.map(tile)}
                  {k === 0 && t.draw?.bye && (
                    <div className="card inset gold">Bye · {get(t.teams, t.draw.bye).name}</div>
                  )}
                  {!group.length && <div className="card inset muted">Pairings pending</div>}
                </div>
              </div>
            )
          })}
        </div>
      )}
      {!list.length && tab === 'Matches' && <p>No fixtures scheduled yet.</p>}
    </div>
  )
}
export function Standings({ t, scores }) {
  const { table, players } = metrics(t, Object.values(scores))
  return (
    <div className="stack">
      <h1>Standings</h1>
      <div className="card scroll">
        <table className="points">
          <thead>
            <tr>
              {['Team', 'P', 'W', 'L', 'T', 'NRR', 'Pts'].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((x, k) => (
              <tr key={x.id}>
                <td>
                  <div className="flex gap-3 items-center">
                    <small>{k + 1}</small>
                    <Crest team={x.team} size={30} />
                    <strong>{x.team.name}</strong>
                  </div>
                </td>
                {['played', 'won', 'lost', 'tied'].map((z) => (
                  <td key={z}>{x[z]}</td>
                ))}
                <td>{x.nrr === null ? '–' : (x.nrr > 0 ? '+' : '') + x.nrr.toFixed(3)}</td>
                <td className="gold">
                  <b>{x.points}</b>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="help">
        All completed matches · Win 2 pts · Tie 1 pt · Loss 0 pts · Ranked by points, then net run rate.
      </p>
      <div className="grid gap-4 lg:grid-cols-3">
        {[
          ['runs', 'Orange Cap', '#ff9b3c'],
          ['wickets', 'Purple Cap', '#c199ff'],
          ['mvp', 'Tournament MVP', '#ffd061'],
        ].map(([key, title, color]) => {
          const leaders = players
            .filter((p) => p[key])
            .sort((a, b) => b[key] - a[key])
            .slice(0, 10)
          return (
            <section className="card cap-card" key={key} style={{ '--cap': color }}>
              <div className="row inset">
                <h3 style={{ color }}>
                  <Trophy size={18} />
                  {title}
                </h3>
                <small>{key === 'mvp' ? 'Points' : key}</small>
              </div>
              {leaders.length > 0 && (
                <div className="cap-leader">
                  <Crest team={get(t.teams, leaders[0].team)} size={62} />
                  <div>
                    <small>LEADER</small>
                    <h2>{person(get(t.teams, leaders[0].team), leaders[0].player)}</h2>
                  </div>
                  <strong>{leaders[0][key]}</strong>
                </div>
              )}
              {leaders.slice(1).map((p, j) => {
                const tm = get(t.teams, p.team)
                return (
                  <div className="row squad" key={p.player}>
                    <span>
                      <span className="rank">{j + 2}</span> {person(tm, p.player)}{' '}
                      <small className="inline">{tm.code}</small>
                    </span>
                    <b style={{ color }}>{p[key]}</b>
                  </div>
                )
              })}
              {!leaders.length && <p className="inset">Awaiting play</p>}
            </section>
          )
        })}
      </div>
      <small>
        Live awards include matches in progress. MVP awards 1 point per run, 25 per wicket and 10 per catch,
        stumping or run out.
      </small>
    </div>
  )
}
