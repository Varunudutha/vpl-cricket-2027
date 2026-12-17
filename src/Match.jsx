import { Honours } from './Honours.jsx'
import React, { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Target,
  Share2,
  MapPin,
  Radio,
  ClipboardList,
  Users,
  ChartLine,
  MessagesSquare,
  Copy,
  Check,
  Handshake,
  MessageCircle,
  CalendarDays,
} from 'lucide-react'
import { get, person, rate, ov } from '../shared/engine.js'
import { describe } from '../shared/commentary.js'
import { Crest, Status, Tabs, Modal, ThisOver, Figures, Ball, date, link } from './ui.jsx'
import { Squads } from './Tournament.jsx'

export function equation({ done, result, i, status }) {
  if (!i) return 'Awaiting the toss'
  if (done) return result
  if (i.closed) return i.field.name + ' need ' + (i.runs + 1) + ' to win'
  if (i.target)
    return i.bat.name + ' need ' + (i.target - i.runs) + ' runs in ' + (i.limit - i.legal) + ' balls'
  return i.bat.name + ' batting first'
}
const scoreText = (i) => i.runs + '/' + i.wickets
function Side({ team, data, reverse, scheduled }) {
  return (
    <div className={'side ' + (reverse ? 'reverse' : '')} style={{ '--accent': team.color }}>
      <Crest team={team} size="var(--badge)" />
      <div className="team-score">
        <h2>{team.name}</h2>
        {data ? (
          <div className="numbers">
            <motion.b
              key={scoreText(data)}
              initial={{ opacity: 0.6, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24 }}
            >
              {scoreText(data)}
            </motion.b>
            <span>
              ({ov(data.legal)}
              <small> / {data.limit / 6}</small>)
            </span>
          </div>
        ) : (
          <span className="await">{reverse && !scheduled ? 'Yet to bat' : team.ward}</span>
        )}
      </div>
    </div>
  )
}
function Share({ close, t, m, s }) {
  const [copied, copy] = useState(false)
  const summary = [
    t.title + ' · ' + m.stage,
    get(t.teams, m.a).name + ' vs ' + get(t.teams, m.b).name,
    ...s.innings.map((i) => i.bat.code + ' ' + scoreText(i) + ' (' + ov(i.legal) + ' ov)'),
    s.i ? equation(s) : date(m.when) + ' IST',
    link(m.id),
  ].join('\n')
  return (
    <Modal title="Share match" close={close}>
      <div className="share-text">{summary}</div>
      {__PRACTICE__ && (
        <p className="help">
          Private practice link. Scores on this device are separate from the public server.
        </p>
      )}
      <a
        className="btn whatsapp"
        href={'https://wa.me/?text=' + encodeURIComponent(summary)}
        target="_blank"
        rel="noreferrer"
      >
        <MessageCircle />
        Share on WhatsApp
      </a>
      <button
        className="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(summary)
            copy(true)
          } catch {
            window.prompt('Copy match details', summary)
          }
        }}
      >
        {copied ? <Check /> : <Copy />}
        {copied ? 'Copied' : 'Copy summary & link'}
      </button>
    </Modal>
  )
}
export function Hero({ t, m, s }) {
  const { i, status, innings } = s,
    [share, toggle] = useState(false)
  const chase = !!i?.target && !s.done
  return (
    <>
      <section className="hero">
        <div className="scene">
          <div className="meta row">
            <div className="flex items-center flex-wrap gap-x-3 gap-y-1">
              <Status status={status} />
              <span>
                {m.stage} <b className="sep">•</b> T{m.overs}
              </span>
              <span className="venue">
                <MapPin size={15} />
                {m.venue}
              </span>
            </div>
            <button className="btn glass" aria-label="Share match" onClick={() => toggle(true)}>
              <Share2 size={16} />
              <span>Share</span>
            </button>
          </div>
          <div className="versus">
            <Side team={i?.bat || get(t.teams, m.a)} data={i} />
            <div className="vs">
              <span>VS</span>
            </div>
            <Side
              team={i?.field || get(t.teams, m.b)}
              data={innings.length === 2 ? innings[0] : null}
              reverse
              scheduled={!i}
            />
          </div>
          <div className="equation" aria-live="polite">
            <Target size={20} />
            {chase ? (
              <span>
                {i.bat.name} need <b>{i.target - i.runs} runs</b> in <b>{i.limit - i.legal} balls</b>
              </span>
            ) : (
              <b>{i ? equation(s) : date(m.when) + ' IST'}</b>
            )}
          </div>
        </div>
        {chase && (
          <div className="chase-track">
            <div className="row">
              <span>Chase progress</span>
              <strong>
                {i.runs} / {i.target} runs
              </strong>
            </div>
            <div
              className="track"
              role="progressbar"
              aria-label="Target progress"
              aria-valuenow={Math.min(i.runs, i.target)}
              aria-valuemax={i.target}
            >
              <motion.div
                initial={false}
                animate={{ width: Math.min(100, (i.runs / i.target) * 100) + '%' }}
              />
              <span
                style={{ left: Math.min(100, (i.legal / i.limit) * 100) + '%' }}
                title="Percentage of balls used"
              />
            </div>
            <small>{i.limit - i.legal} balls left · Marker shows innings time used</small>
          </div>
        )}
        {i && (
          <div className="bar">
            {i.target > 0 && (
              <div>
                Target <strong>{i.target}</strong>
              </div>
            )}
            <div>
              CRR <strong>{rate(i.runs, i.legal)}</strong>
            </div>
            {!!chase && (
              <div>
                RRR <strong>{rate(i.target - i.runs, i.limit - i.legal)}</strong>
              </div>
            )}
            <div>
              <Handshake size={17} /> Partnership{' '}
              <strong>
                {i.part.runs} ({i.part.balls})
              </strong>
            </div>
            {i.free && !i.closed && <b className="gold">FREE HIT</b>}
          </div>
        )}
      </section>
      {share && <Share {...{ t, m, s }} close={() => toggle(false)} />}
    </>
  )
}
function Commentary({ i, compact, more }) {
  const [n, setN] = useState(30)
  const lines = i.history
    .slice()
    .reverse()
    .slice(0, compact ? 5 : n)
  return (
    <section className="card">
      <div className="inset row">
        <h3>
          <MessagesSquare size={20} />
          {compact ? 'Recent commentary' : 'Ball by ball'}
        </h3>
        {compact && (
          <button className="text-btn" onClick={more}>
            View all
          </button>
        )}
      </div>
      {lines.map((h, k) => {
        const { pair, headline } = describe(i, h)
        return (
          <div key={i.history.length - k} className="line">
            <b>{h.mark}</b>
            <Ball h={h} />
            <div>
              <span className="muted">{pair}</span>
              <p className={h.out ? 'danger' : h.boundary ? 'aqua' : ''}>{headline}</p>
            </div>
            <b>
              {h.score}/{h.wickets}
            </b>
          </div>
        )
      })}
      {!lines.length && <p className="inset">Waiting for the opening ball.</p>}
      {!compact && lines.length < i.history.length && (
        <button className="btn w-full" onClick={() => setN(n + 30)}>
          Earlier deliveries
        </button>
      )}
    </section>
  )
}
function Graph({ s, compact = false }) {
  const [mode, change] = useState('Worm'),
    [focus, setFocus] = useState(null)
  const colors = s.innings.length === 2 ? ['#c19aff', '#20ddfa'] : ['#20ddfa'],
    count = s.i.limit / 6
  const series = s.innings.map((i) => {
    let runs = 0
    const vals = i.overs.map((o, j) => {
      runs += o.runs
      return mode === 'Manhattan'
        ? o.runs
        : mode === 'Worm'
          ? runs
          : +rate(runs, Math.min((j + 1) * 6, i.legal)) || 0
    })
    return { name: i.bat.code, vals: [0, ...vals] }
  })
  const peak = Math.max(4, ...series.flatMap((x) => x.vals)),
    step = Math.ceil(peak / 4 / (peak > 50 ? 10 : 1)) * (peak > 50 ? 10 : 1)
  const w = compact ? 410 : 740,
    H = compact ? 165 : 260
  const x = (k) => 40 + ((w - 53) * k) / count,
    y = (v) => H + 10 - (H * v) / (step * 4)
  const bar = (w - 53) / count / 2.5
  return (
    <section className="card graph inset">
      <div className="row">
        <h3>
          <ChartLine size={20} />
          Run comparison
        </h3>
        <select
          aria-label="Graph type"
          value={mode}
          onChange={(e) => {
            change(e.target.value)
            setFocus(null)
          }}
        >
          {['Worm', 'Manhattan', 'Run rate'].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </div>
      <div className="legend">
        {series.map((q, k) => (
          <span style={{ '--clr': colors[k] }} key={q.name}>
            {q.name}
            {focus !== null ? '  ' + (q.vals[focus] ?? '–') : ''}
          </span>
        ))}
        {focus !== null && <small>Over {focus}</small>}
      </div>
      <svg
        viewBox={'0 0 ' + w + ' ' + (H + 44)}
        className="plot"
        aria-label={mode + ' by over'}
        role="img"
        onPointerLeave={() => setFocus(null)}
      >
        {[0, 1, 2, 3, 4].map((k) => (
          <g key={k}>
            <text x="30" y={y(k * step) + 4} textAnchor="end">
              {k * step}
            </text>
            <line
              x1="40"
              x2={w - 13}
              y1={y(k * step)}
              y2={y(k * step)}
              stroke="#334761"
              strokeDasharray="4 4"
            />
          </g>
        ))}
        {Array.from({ length: count + 1 }, (_, k) => k).map(
          (k) =>
            (k === count || k % Math.ceil(count / 5) === 0) && (
              <text key={k} x={x(k)} y={H + 34} textAnchor="middle">
                {k}
              </text>
            ),
        )}
        {series.map(({ name, vals }, k) => (
          <g key={name + mode} stroke={colors[k]} fill={colors[k]}>
            {mode === 'Manhattan' ? (
              vals
                .slice(1)
                .map((v, j) => (
                  <motion.rect
                    key={j}
                    x={x(j + 0.5) + (k - 1) * bar}
                    width={bar - 0.6}
                    stroke="none"
                    initial={{ height: 0, y: y(0) }}
                    animate={{ height: y(0) - y(v), y: y(v) }}
                  />
                ))
            ) : (
              <>
                <motion.path
                  initial={{ pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 0.65 }}
                  fill="none"
                  strokeWidth="3"
                  strokeLinejoin="round"
                  d={vals.map((v, j) => (j ? 'L' : 'M') + x(j) + ' ' + y(v)).join(' ')}
                />
                <circle r="4" cx={x(vals.length - 1)} cy={y(vals.at(-1))} />
              </>
            )}
          </g>
        ))}
        {Array.from({ length: count }, (_, k) => (
          <rect
            key={k}
            x={x(k)}
            y={0}
            width={x(1) - 40}
            height={H + 15}
            fill={focus === k + 1 ? '#ffffff12' : 'transparent'}
            onPointerMove={() => setFocus(k + 1)}
            onClick={() => setFocus(k + 1)}
          />
        ))}
      </svg>
      <small className="text-center">Overs</small>
    </section>
  )
}
function Scorecard({ s }) {
  return (
    <div className="stack">
      {[...s.innings].reverse().map((i) => (
        <div className="stack" key={i.bat.id}>
          <div className="row">
            <h2>
              <Crest team={i.bat} size={42} /> {i.bat.name}
            </h2>
            <b>
              {scoreText(i)} ({ov(i.legal)})
            </b>
          </div>
          <Figures i={i} full />
        </div>
      ))}
    </div>
  )
}
export function Match({ t, m, s, scores }) {
  const { i } = s,
    [tab, change] = useState('Live'),
    [selected, select] = useState('')
  const options = [
    ['Live', Radio],
    ['Scorecard', ClipboardList],
    ['Commentary', MessagesSquare],
    ['Squads', Users],
    ['Graphs', ChartLine],
  ]
  const teams = [m.a, m.b].map((id) => get(t.teams, id))
  return (
    <>
      <AnimatePresence>
        {m.video.on && (
          <motion.div
            className="player"
            initial={{ height: 0 }}
            animate={{ height: 'auto' }}
            exit={{ height: 0 }}
          >
            <iframe
              src={'https://www.youtube-nocookie.com/embed/' + m.video.youtube + '?playsinline=1'}
              title="YouTube live broadcast"
              allow="accelerometer; autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
            />
          </motion.div>
        )}
      </AnimatePresence>
      <Hero {...{ t, m, s }} />
      {s.done && (m.stage === 'Final' || t.leagueClosed) && (
        <Honours t={t} scores={scores} current={m.id} />
      )}
      {i ? (
        <>
          <Tabs kind="match-tabs" items={options} value={tab} onChange={change} />
          <motion.div key={tab} initial={{ opacity: 0.6, y: 5 }} animate={{ opacity: 1, y: 0 }}>
            {tab === 'Live' && (
              <div className="livegrid">
                <div className="stack">
                  <div className="fig">
                    {i.closed ? (
                      <div className="card inset stack">
                        <h2>{equation(s)}</h2>
                        <p>
                          {i.bat.name} · {scoreText(i)} after {ov(i.legal)} overs
                        </p>
                        <button className="btn" onClick={() => change('Scorecard')}>
                          Full scorecard
                        </button>
                      </div>
                    ) : (
                      <Figures i={i} />
                    )}
                  </div>
                  <div className="comm">
                    <Commentary i={i} compact more={() => change('Commentary')} />
                  </div>
                </div>
                <div className="stack">
                  <div className="ovr">
                    <ThisOver i={i} />
                  </div>
                  <div className="runs">
                    <Graph s={s} compact />
                  </div>
                </div>
              </div>
            )}
            {tab === 'Scorecard' && <Scorecard s={s} />}
            {tab === 'Commentary' && (
              <div className="stack">
                <ChoiceInnings s={s} selected={selected} select={select} />
                <Commentary key={selected} i={s.innings.find((q) => q.bat.id === selected) || i} />
              </div>
            )}
            {tab === 'Squads' && <Squads teams={teams} m={m} />}
            {tab === 'Graphs' && <Graph s={s} />}
          </motion.div>
        </>
      ) : (
        <div className="mt-6 stack">
          <h2>Match squads</h2>
          <Squads teams={teams} m={m} />
        </div>
      )}
      <div className="details">
        <CalendarDays size={16} />
        {date(m.when)} IST <MapPin size={16} />
        {m.venue}
      </div>
    </>
  )
}
function ChoiceInnings({ s, selected, select }) {
  return (
    <select
      aria-label="Commentary innings"
      value={selected || s.i.bat.id}
      onChange={(e) => select(e.target.value)}
    >
      {s.innings.map((x) => (
        <option key={x.bat.id} value={x.bat.id}>
          {x.bat.name} innings
        </option>
      ))}
    </select>
  )
}
export function Overlay({ m, s, connected }) {
  if (!m || !s?.i || !connected) return null
  const { i } = s,
    p = get(i.bowlers, i.bowler)
  return (
    <div className="bug">
      <div className="bug-tag">
        <span>VPL 27</span>
        <span>{s.status.toUpperCase()}</span>
      </div>
      <div className="bugmain">
        <div className="bug-crests">
          <Crest team={i.bat} size="4.6vw" />
          <Crest team={i.field} size="3.6vw" />
        </div>
        <div>
          {i.bat.code} <span>v {i.field.code}</span>
        </div>
        <motion.b
          key={i.runs + '-' + i.wickets}
          initial={{ opacity: 0.6, y: 5 }}
          animate={{ opacity: 1, y: 0 }}
        >
          {scoreText(i)}
        </motion.b>
        <div>
          {ov(i.legal)} <span>/ {m.overs}</span>
        </div>
        <div className="bugplayers">
          {!i.closed &&
            [i.on, i.off].filter(Boolean).map((id) => {
              const b = get(i.batters, id)
              return (
                <div key={id}>
                  {person(i.bat, id)}
                  {id === i.on ? ' *' : ''}{' '}
                  <b>
                    {b.runs} ({b.balls})
                  </b>
                </div>
              )
            })}
        </div>
        {!i.closed && (
          <div>
            {person(i.field, i.bowler)}{' '}
            <b>
              {p.wickets}-{p.conceded}
            </b>{' '}
            <span>({ov(p.legal)})</span>
          </div>
        )}
        {i.closed && <div>{s.status}</div>}
      </div>
      <div className="bugfoot">
        <span>
          {m.stage} · {i.bat.code} v {i.field.code}
        </span>
        <strong>{equation(s)}</strong>
        <span className="overlay-balls">
          {i.overs
            .at(-1)
            ?.balls.slice(-6)
            .map((h, k) => (
              <Ball key={k + '-' + h.label} h={h} />
            ))}
        </span>
        <span>
          {i.free && !i.closed ? 'FREE HIT · ' : ''}CRR {rate(i.runs, i.legal)}
        </span>
      </div>
    </div>
  )
}
