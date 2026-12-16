import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'
import { apply, uid, score, get } from '../shared/engine.js'
import { demo } from '../shared/demo.js'

const localKey = __PRACTICE__ ? 'vpl-practice-27' : 'vpl-last-view'
async function api(path, body) {
  const r = await fetch('/api/' + path, {
    ...(body
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
    cache: 'no-store',
    signal: AbortSignal.timeout(8500),
  })
  const d = await r.json()
  if (!r.ok) throw Object.assign(new Error(d.error || 'Unable to save'), { status: r.status })
  return d
}
function read() {
  try {
    return JSON.parse(localStorage.getItem(localKey))
  } catch {
    return null
  }
}
export function useLive() {
  const [t, set] = useState(() => read() || (__PRACTICE__ ? demo() : null))
  const ref = useRef(t),
    lock = useRef(false),
    syncing = useRef(false),
    retrySync = useRef(false),
    socket = useRef()
  const [connected, online] = useState(__PRACTICE__),
    [admin, auth] = useState(__PRACTICE__),
    [error, alert] = useState(''),
    [pending, busy] = useState(false),
    [flash, show] = useState(null)
  function save(s) {
    if (__PRACTICE__) localStorage.setItem(localKey, JSON.stringify(s))
    else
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
      auth(d.admin)
      online(!!socket.current?.connected)
    } catch {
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
        if (h.bursts.length) show({ id: m.id, key: p.key, bursts: h.bursts })
      } else show(null)
    } catch (err) {
      if (__PRACTICE__) throw err
      sync()
    }
  }
  useEffect(() => {
    if (__PRACTICE__) {
      const change = (e) => {
        if (e.key === localKey && e.newValue) {
          ref.current = JSON.parse(e.newValue)
          set(ref.current)
        }
      }
      window.addEventListener('storage', change)
      return () => window.removeEventListener('storage', change)
    }
    const s = (socket.current = io({ transports: ['websocket', 'polling'], tryAllTransports: true }))
    sync()
    s.on('revision', (rev) => {
      if (syncing.current && rev !== ref.current?.revision) retrySync.current = true
      else sync()
    })
    s.on('change', receive)
    s.on('disconnect', () => online(false))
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
    const timer = setTimeout(() => show(null), 1950)
    return () => clearTimeout(timer)
  }, [flash])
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
      if (t.revision !== ref.current.revision) throw Error('Score changed. Check the new score first.')
      const key = uid()
      if (__PRACTICE__) {
        const state = apply(t, c)
        receive({ revision: state.revision, state, command: c, key })
      } else receive(await api('command', { revision: t.revision, key, command: c }))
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
    connected,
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
