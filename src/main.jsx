import React, { useMemo, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import { Radio, CalendarDays, Trophy, Users, LockKeyhole, WifiOff, X } from 'lucide-react'
import '@fontsource/oswald/latin-600.css'
import '@fontsource/oswald/latin-700.css'
import './style.css'
import './premium.css'
import './glass.css'
import './broadcast.css'
import { autoCrests } from '../shared/mascots.js'
import { FX } from './Broadcast.jsx'
import { score, get } from '../shared/engine.js'
import { TournamentPicker } from './TournamentPicker.jsx'
import { withCup, activeCup } from './links.js'
import './tournaments.css'
import { useLive } from './live.js'
import { Mark, Tabs, Crest, CrestMap, ErrorContext } from './ui.jsx'
import { Match, Overlay } from './Match.jsx'
import { Squads, Standings, Fixtures } from './Tournament.jsx'
import { Admin } from './Admin.jsx'
const params = new URLSearchParams(location.search)
const [, route, pathId] = location.pathname.split('/')
const overlay = route === 'overlay' || (__PRACTICE__ && params.has('overlay'))
if (__BACKEND__ && route === 'admin') location.replace(__BACKEND__ + '/admin' + location.search)
const id =
  pathId ||
  (route === 'admin' && params.get('match')) ||
  (__PRACTICE__ && (params.get('match') || params.get('overlay')))
if (overlay) document.documentElement.className = 'transparent'
const pages = [
  ['Match Centre', Radio],
  ['Fixtures', CalendarDays],
  ['Standings', Trophy],
  ['Teams', Users],
]
function App() {
  const live = useLive(),
    { t, error, alert, connected, flash } = live
  const [page, show] = useState(
    route === 'admin' || (__PRACTICE__ && params.has('desk')) ? 'Scorer' : 'Match Centre',
  )
  const [selected, select] = useState(id)
  const crests = useMemo(() => autoCrests(t?.teams || []), [t?.teams])
  const scores = useMemo(() => Object.fromEntries((t?.matches || []).map((m) => [m.id, score(t, m)])), [t])
  useEffect(() => {
    if (!error) return
    const timer = setTimeout(() => alert(''), 6000)
    return () => clearTimeout(timer)
  }, [error])
  useEffect(() => {
    if (t) document.title = t.title + ' · ' + (overlay ? 'Overlay' : page)
  }, [t?.title, page])
  const latest = t?.matches.find(
    (q) => scores[q.id].status === 'Live' || scores[q.id].status === 'Innings break',
  )
  useEffect(() => {
    if (!overlay && !selected && latest && connected) select(latest.id)
  }, [selected, latest?.id, connected])
  if (live.missing)
    return overlay ? null : (
      <div className="waiting stack">
        <Mark />
        <h2>Tournament unavailable</h2>
        <p>Check the tournament link or choose another tournament from the home page.</p>
        <a href="/" className="btn">
          Go to home page
        </a>
      </div>
    )
  if (!t)
    return overlay ? null : (
      <div className="waiting stack">
        <Mark />
        <p>Connecting to the match centre… The first visit after a break can take about a minute.</p>
        <button className="btn" onClick={live.sync}>
          Retry
        </button>
      </div>
    )
  const m =
    get(t.matches, selected) ||
    (!overlay &&
      (t.matches.find((q) => scores[q.id].status === 'Live') ||
        t.matches.find((q) => scores[q.id].status === 'Innings break') ||
        [...t.matches].filter((q) => !q.events.length).sort((a, b) => a.when.localeCompare(b.when))[0] ||
        [...t.matches].sort((a, b) => b.when.localeCompare(a.when))[0]))
  const s = scores[m?.id]
  if (overlay)
    return (
      <CrestMap.Provider value={crests}>
        <Overlay {...{ m, s, connected }} />
        {connected && m && <FX flash={flash} id={m.id} />}
      </CrestMap.Provider>
    )
  function navigate(next) {
    if (__BACKEND__ && next === 'Scorer')
      return location.assign(
        withCup(__BACKEND__ + '/admin' + (m ? '?match=' + encodeURIComponent(m.id) : '')),
      )
    if (m && next === 'Scorer') select(m.id)
    show(next)
    alert('')
    window.scrollTo(0, 0)
  }
  function open(match) {
    select(match)
    navigate('Match Centre')
    history.replaceState(null, '', withCup(__PRACTICE__ ? '/?match=' + match : '/match/' + match))
  }
  const props = {
    ...live,
    m,
    s,
    scores,
    select,
    open,
    run: (c) => {
      if (m && ['event', 'undo'].includes(c.op)) select(m.id)
      if (['clearDemo', 'cancel'].includes(c.op) || (c.op === 'removeTeam' && c.fixtures?.includes(m?.id)))
        select('')
      return live.run(c)
    },
  }
  return (
    <CrestMap.Provider value={crests}>
      <header>
        <div className="wrap mast">
          <button
            className="brand"
            onClick={() => {
              select('')
              history.replaceState(null, '', withCup('/'))
              navigate('Match Centre')
            }}
          >
            <Mark />
            <span>{t.title}</span>
          </button>
          <Tabs items={pages} kind="nav" value={page} onChange={navigate} />
          <button
            className={'btn deskbtn ' + (page === 'Scorer' ? 'current' : '')}
            onClick={() => navigate('Scorer')}
          >
            <LockKeyhole size={16} /> Scorer<span> desk</span>
          </button>
        </div>
      </header>
      {!connected && (
        <div className="offline">
          <WifiOff size={18} /> Connection lost · Scores may be outdated{' '}
          <button onClick={live.sync}>Retry</button>
        </div>
      )}
      <ErrorContext.Provider value={error}>
        <main className={'wrap ' + (page === 'Scorer' ? 'scoring-page' : '')}>
          <TournamentPicker {...props} desk={page === 'Scorer'} />
          {page === 'Match Centre' && t.matches.length > 1 && (
            <div className="match-rail" aria-label="Match selector">
              {t.matches.map((q) => (
                <button
                  key={q.id}
                  className={'rail-match ' + (m?.id === q.id ? 'chosen' : '')}
                  onClick={() => open(q.id)}
                  aria-pressed={m?.id === q.id}
                >
                  <span className="rail-status">{scores[q.id].status}</span>
                  <strong>
                    <Crest team={get(t.teams, q.a)} size={24} />
                    {get(t.teams, q.a).code} <small>v</small> {get(t.teams, q.b).code}
                    <Crest team={get(t.teams, q.b)} size={24} />
                  </strong>
                  <small>
                    {q.stage} · T{q.overs}
                  </small>
                </button>
              ))}
            </div>
          )}
          {page === 'Match Centre' &&
            (m ? (
              selected && selected !== m.id ? (
                <div className="card inset stack">
                  <h2>Match unavailable</h2>
                  <button className="btn" onClick={() => open(m.id)}>
                    Current match
                  </button>
                </div>
              ) : (
                <Match key={m.id} {...props} />
              )
            ) : (
              <div className="empty card stack opening">
                <div className="season-label">{activeCup === 'main' ? 'JANUARY · 2027' : 'TOURNAMENT'}</div>
                <Trophy size={42} />
                <h1>{t.title}</h1>
                <p>
                  The next chapter of village cricket. Fixtures will appear as soon as the organiser
                  schedules them.
                </p>
                <button className="btn" onClick={() => navigate('Scorer')}>
                  Open scorer desk
                </button>
                <button className="btn" onClick={() => navigate('Fixtures')}>
                  Explore fixtures
                </button>
              </div>
            ))}
          {page === 'Scorer' && <Admin {...props} />}
          {page === 'Fixtures' && <Fixtures {...props} />}
          {page === 'Standings' && <Standings {...props} />}
          {page === 'Teams' && (
            <div className="stack">
              <h1>Teams & squads</h1>
              {!t.teams.length && <p>Registrations have not started.</p>}
              <Squads teams={t.teams} />
            </div>
          )}
        </main>
      </ErrorContext.Provider>
      <footer className="wrap row">
        <span>
          {t.title}
          {activeCup === 'main' ? ' · January 2027' : ''}
        </span>
        {!__PRACTICE__ && connected && (
          <button
            type="button"
            onClick={live.probe}
            title="Median of five socket round trips. Excludes storage and rendering."
            aria-live="polite"
          >
            {live.latency || 'Test connection'}
          </button>
        )}
        <span>
          {__PRACTICE__
            ? 'Practice · This browser only'
            : t.demo
              ? 'Sample tournament'
              : connected
                ? 'Connected'
                : 'Offline'}
        </span>
      </footer>
      {m && page === 'Match Centre' && <FX flash={flash} id={m.id} />}
      {error && (
        <button className="toast" role="alert" onClick={() => alert('')}>
          {error}
          <X size={20} />
        </button>
      )}
    </CrestMap.Provider>
  )
}
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
)
if (!__PRACTICE__ && import.meta.env.PROD && !overlay && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Service worker unavailable'))
