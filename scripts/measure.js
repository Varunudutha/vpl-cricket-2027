// Loopback only. This test never opens or changes the tournament database.
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { io } from 'socket.io-client'
import { uid, dot } from '../shared/engine.js'
import { service } from '../server/index.js'
const viewers = 50,
  deliveries = 30,
  dir = mkdtempSync(join(tmpdir(), 'vpl-measure-')),
  password = uid(),
  origin = 'http://localhost:3000'
const databaseUrl = process.env.MEASURE_DATABASE_URL
if (databaseUrl) {
  const url = new URL(databaseUrl)
  if (!['127.0.0.1', 'localhost'].includes(url.hostname) || url.pathname !== '/vpl_measure')
    throw Error('Use a fresh local vpl_measure database.')
}
const app = await service({ databaseUrl, origin, password, seed: true, file: join(dir, 'test.db') })
const sockets = [],
  samples = []
const timer = setTimeout(() => {
  console.error('Timed out')
  process.exit(1)
}, 60000)
try {
  app.http.listen(0, '127.0.0.1')
  await once(app.http, 'listening')
  const url = 'http://127.0.0.1:' + app.http.address().port
  let cookie = ''
  const post = async (path, body) => {
    const r = await fetch(url + '/api/' + path, {
      method: 'POST',
      headers: { origin, cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!r.ok) throw Error(await r.text())
    return r
  }
  const login = await post('login', { password })
  cookie = login.headers.get('set-cookie').split(';')[0]
  await Promise.all(
    Array.from({ length: viewers }, () => {
      const s = io(url, { transports: ['websocket'], forceNew: true, extraHeaders: { origin } })
      sockets.push(s)
      return once(s, 'revision')
    }),
  )
  for (let revision = 0; revision < deliveries * 2; revision++) {
    const key = uid(),
      id = 'tigers-eagles'
    const command =
      revision % 2 ? { op: 'undo', id } : { op: 'event', id, event: dot(revision % 6 === 0 ? 6 : 1) }
    let start
    const listeners = sockets.map((s) =>
      once(s, 'change').then(([patch]) => {
        if (patch.key !== key) throw Error('Unexpected update')
        return performance.now() - start
      }),
    )
    start = performance.now()
    await (await post('command', { revision, key, command })).json()
    const times = await Promise.all(listeners)
    if (!(revision % 2)) samples.push(Math.max(...times))
  }
  samples.sort((a, b) => a - b)
  const pct = (p) => Number(samples[Math.ceil(p * samples.length) - 1].toFixed(1))
  console.log(
    JSON.stringify({
      viewers,
      deliveries,
      metric: 'HTTP send to slowest local Socket.IO receiver per ball, ms',
      p50: pct(0.5),
      p95: pct(0.95),
      max: pct(1),
    }),
  )
} finally {
  clearTimeout(timer)
  sockets.forEach((s) => s.disconnect())
  await app.close()
  rmSync(dir, { recursive: true, force: true })
}
