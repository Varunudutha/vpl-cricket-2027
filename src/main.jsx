import React, { useMemo, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { MotionConfig } from 'framer-motion'
import { Radio, CalendarDays, Trophy, Users, LockKeyhole, WifiOff, X } from 'lucide-react'
import '@fontsource/oswald/latin-600.css'
import '@fontsource/oswald/latin-700.css'
import './style.css'
import { score, get } from '../shared/engine.js'
import { useLive } from './live.js'
import { Mark, Tabs, FX, ErrorContext } from './ui.jsx'
import { Match, Overlay } from './Match.jsx'
import { Squads, Standings, Fixtures } from './Tournament.jsx'
import { Admin } from './Admin.jsx'
const params = new URLSearchParams(location.search)
const [, route, pathId] = location.pathname.split('/')
const overlay = route === 'overlay' || (__PRACTICE__ && params.has('overlay'))
const id = pathId || (__PRACTICE__ && (params.get('match') || params.get('overlay')))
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
  const [page, show] = useState(route === 'admin' ? 'Scorer' : 'Match Centre')
  const [selected, select] = useState(id)
  const scores = useMemo(
    () => Object.fromEntries((t?.matches || []).map((m) => [m.id, score(t, m)])),
    [t],
  )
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
  if (!t)
    return overlay ? null : (
      <div className="waiting stack">
        <Mark />
        <p>Connecting to the match centre…</p>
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
      <>
        <Overlay {...{ m, s, connected }} />
        {connected && m && <FX flash={flash} id={m.id} />}
      </>
    )
  function navigate(next) {
    if (m && next === 'Scorer') select(m.id)
    show(next)
    alert('')
    window.scrollTo(0, 0)
  }
  function open(match) {
    select(match)
    navigate('Match Centre')
    history.replaceState(null, '', __PRACTICE__ ? '/?match=' + match : '/match/' + match)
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
      if (['clearDemo', 'cancel'].includes(c.op)) select('')
      return live.run(c)
    },
  }
  return (
    <>
      <header>
        <div className="wrap mast">
          <button
            className="brand"
            onClick={() => {
              select('')
              history.replaceState(null, '', '/')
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
        <main className="wrap">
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
              <div className="empty card stack">
                <Trophy size={42} />
                <h1>{t.title}</h1>
                <p>January 2027 · Fixtures will appear here when the organiser schedules them.</p>
                <button className="btn" onClick={() => navigate('Scorer')}>
                  Open scorer desk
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
        <span>{t.title} · January 2027</span>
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
      {m && ['Match Centre', 'Scorer'].includes(page) && <FX flash={flash} id={m.id} />}
      {error && (
        <button className="toast" role="alert" onClick={() => alert('')}>
          {error}
          <X size={20} />
        </button>
      )}
    </>
  )
}
createRoot(document.getElementById('root')).render(
  <MotionConfig reducedMotion="user">
    <App />
  </MotionConfig>,
)
if (!__PRACTICE__ && import.meta.env.PROD && !overlay && 'serviceWorker' in navigator)
  navigator.serviceWorker.register('/sw.js').catch(() => console.warn('Service worker unavailable'))
