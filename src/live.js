import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { apply, blank, uid, score, get } from '../shared/engine.js'
import { demo } from '../shared/demo.js'

import { activeCup, withCup } from './links.js'
const keyFor = (id) =>
  (__PRACTICE__ ? 'vpl-practice-27' : 'vpl-last-view' + __BACKEND__) + (id === 'main' ? '' : ':cup:' + id)
const localKey = keyFor(activeCup)
const listKey = 'vpl-practice-cups'
function directory() {
  return read(listKey) || [{ id: 'main', title: read(keyFor('main'))?.title || 'Village Premier League' }]
}
function unavailable() {
  return Object.assign(Error('Tournament not found. Check the link.'), { status: 404 })
}
async function api(path, body) {
  if (__BACKEND__ && body) throw Error('Open the scorer desk to edit.')
  const endpoint = __BACKEND__ && path === 'state' ? 'public' : path
  const r = await fetch(withCup(__BACKEND__ + '/api/' + endpoint), {
    credentials: __BACKEND__ ? 'omit' : 'same-origin',
    ...(body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(body ? 20000 : 80000),
  })
  const d = await r.json()
  if (!r.ok) throw Object.assign(new Error(d.error || 'Unable to save'), { status: r.status })
  if (['state', 'health', 'command'].includes(path) && !d.duplicate && (d.cup ?? 'main') !== activeCup)
    throw unavailable()
  return d
}
function read(key = localKey) {
  try {
    return JSON.parse(localStorage.getItem(key))
  } catch {
    return null
  }
}
export function useLive() {
  const [t, set] = useState(() => read() || (__PRACTICE__ && activeCup === 'main' ? demo() : null))
  const [cups, setCups] = useState(() => (__PRACTICE__ ? directory() : []))
  const [missing, setMissing] = useState(__PRACTICE__ && !t)
  const ref = useRef(t),
    lock = useRef(false),
    syncing = useRef(false),
    retrySync = useRef(false),
    socket = useRef()
  const [connected, online] = useState(__PRACTICE__),
    [latency, setLatency] = useState(''),
    [admin, auth] = useState(__PRACTICE__),
    [error, alert] = useState(''),
    [pending, busy] = useState(false),
    [flash, show] = useState(null)
  function save(s) {
    if (__PRACTICE__) {
      localStorage.setItem(localKey, JSON.stringify(s))
      if (s.title !== ref.current?.title) {
        const list = directory().map((x) => (x.id === activeCup ? { ...x, title: s.title } : x))
        localStorage.setItem(listKey, JSON.stringify(list))
        setCups(list)
      }
    } else
      try {
        localStorage.setItem(localKey, JSON.stringify(s))
      } catch {}
    ref.current = s
    set(s)
  }
  async function sync(force = true) {
    if (__PRACTICE__ || syncing.current) return
    syncing.current = true
    const before = ref.current
    try {
      if (force === false && before && socket.current?.connected) {
        const check = await api('health')
        if (check.revision === before.revision) {
          online(true)
          return
        }
      }
      const d = await api('state')
      if (ref.current === before || d.state.revision >= ref.current.revision) save(d.state)
      setCups(d.cups || [{ id: activeCup, title: d.state.title }])
      setMissing(false)
      auth(d.admin)
      online(!!socket.current?.connected)
    } catch (e) {
      if (e.status === 404) {
        setMissing(true)
        auth(false)
      }
      online(false)
    } finally {
      syncing.current = false
      if (retrySync.current) {
        retrySync.current = false
        sync()
      }
    }
  }
  function receive(p) {
    if (!p.duplicate && (p.cup ?? 'main') !== activeCup) return
    if (!ref.current || p.duplicate || p.revision > ref.current.revision + 1) {
      if (syncing.current) retrySync.current = true
      else sync()
      return
    }
    if (p.revision <= ref.current.revision) return
    try {
      const s = p.state || apply(ref.current, p.command)
      save(s)
      if (p.command?.event?.type === 'ball') {
        const m = get(s.matches, p.command.id),
          i = score(s, m).i,
          h = i.history.at(-1)
        show(
          h.bursts.length
            ? { id: m.id, key: p.key, bursts: h.bursts, ball: h, bat: i.bat, field: i.field }
            : null,
        )
      } else show(null)
    } catch (err) {
      if (__PRACTICE__) throw err
      sync()
    }
  }
  useEffect(() => {
    if (__PRACTICE__) {
      const change = (e) => {
        if (e.key === listKey) setCups(directory())
        if (e.key === localKey && e.newValue) {
          ref.current = JSON.parse(e.newValue)
          set(ref.current)
        }
      }
      window.addEventListener('storage', change)
      return () => window.removeEventListener('storage', change)
    }
    const s = (socket.current = io(__BACKEND__ || location.origin, {
      auth: { cup: activeCup },
      transports: ['websocket', 'polling'],
      tryAllTransports: true,
    }))
    sync()
    s.on('revision', (rev) => {
      if (syncing.current) {
        if (ref.current && rev !== ref.current.revision) retrySync.current = true
      } else if (__BACKEND__ && rev === ref.current?.revision) online(true)
      else sync()
    })
    s.on('cups', setCups)
    s.on('change', receive)
    s.on('disconnect', () => {
      online(false)
      setLatency('')
    })
    const resume = () => {
      if (!document.hidden) sync()
    }
    document.addEventListener('visibilitychange', resume)
    const timer = setInterval(() => {
      if (!document.hidden) sync(false)
    }, 45000)
    return () => {
      clearInterval(timer)
      s.disconnect()
      document.removeEventListener('visibilitychange', resume)
    }
  }, [])
  useEffect(() => {
    if (!flash) return
    const timer = setTimeout(() => show(null), 2500)
    return () => clearTimeout(timer)
  }, [flash])
  async function probe() {
    if (!socket.current?.connected || latency === 'Testing…') return
    setLatency('Testing…')
    const samples = []
    try {
      for (let n = 0; n < 5; n++) {
        if (n) await new Promise((resolve) => setTimeout(resolve, 250))
        const start = performance.now()
        await socket.current.timeout(3500).emitWithAck('latency')
        samples.push(performance.now() - start)
      }
      samples.sort((a, b) => a - b)
      setLatency(Math.round(samples[2]) + ' ms round trip')
    } catch {
      setLatency('Test failed · Retry')
    }
  }
  async function run(c) {
    if (lock.current) return false
    lock.current = true
    busy(true)
    alert('')
    try {
      if (c.op === 'login' || c.op === 'logout') {
        if (!__PRACTICE__) await api(c.op, { password: c.password })
        auth(c.op === 'login')
        return true
      }
      if (!connected) throw Error('Waiting for live connection. No changes sent.')
      if (c.op === 'newTournament') {
        const title = c.title.trim()
        const id = uid()
        if (!title) throw Object.assign(Error('Enter a tournament name.'), { status: 400 })
        if (__PRACTICE__) {
          if (directory().some((x) => x.title.toLowerCase() === title.toLowerCase()))
            throw Error('Choose a different tournament name.')
          localStorage.setItem(keyFor(id), JSON.stringify({ ...blank(), title }))
          localStorage.setItem(listKey, JSON.stringify([...directory(), { id, title }]))
        } else await api('tournaments', { id, title })
        location.assign(withCup(__PRACTICE__ ? '/?desk=1' : '/admin', id))
        return true
      }
      if (t.revision !== ref.current.revision) throw Error('Score changed. Check the new score first.')
      const key = uid()
      if (__PRACTICE__) {
        if (
          c.op === 'title' &&
          directory().some(
            (x) => x.id !== activeCup && x.title.toLowerCase() === c.title.trim().toLowerCase(),
          )
        )
          throw Error('Choose a different tournament name.')
        const state = apply(t, c)
        receive({ cup: activeCup, revision: state.revision, state, command: c, key })
      } else receive(await api('command', { cup: activeCup, revision: t.revision, key, command: c }))
      return true
    } catch (e) {
      if (!__PRACTICE__ && !e.status) {
        online(false)
        alert('Connection interrupted. Verify the score before trying again.')
      } else alert(e.message)
      if (e.status === 401) auth(false)
      if (!__PRACTICE__) await sync()
      return false
    } finally {
      lock.current = false
      busy(false)
    }
  }
  return {
    t,
    cups,
    missing,
    connected,
    latency,
    probe,
    admin,
    error,
    alert,
    pending,
    run,
    flash,
    sync,
    reset: () => {
      save(demo())
      location.assign('/')
    },
  }
}
