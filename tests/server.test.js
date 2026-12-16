import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { io } from 'socket.io-client'
import { service } from '../server/index.js'
import { uid, dot, score } from '../shared/engine.js'

test(
  'real HTTP, two spectator sockets, atomic idempotent scoring, authentication and restart',
  { timeout: 20000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), 'vpl-'))
    const origin = 'http://localhost:3000',
      password = uid(),
      config = { file: join(dir, 'test.db'), origin, password, seed: true }
    if (process.env.HTTP_TEST_DATABASE_URL) {
      const db = new URL(process.env.HTTP_TEST_DATABASE_URL)
      assert.ok(db.hostname === '127.0.0.1' && db.pathname === '/vpl_http')
      config.databaseUrl = db.href
    }
    let app = await service(config)
    async function listen() {
      app.http.listen(0, '127.0.0.1')
      await once(app.http, 'listening')
      return 'http://127.0.0.1:' + app.http.address().port
    }
    let url = await listen()
    const clients = []
    t.after(async () => {
      for (const s of clients) s.disconnect()
      await app.close()
      rmSync(dir, { recursive: true, force: true })
    })
    const post = (path, body, cookie = '', host = origin) =>
      fetch(url + '/api/' + path, {
        method: 'POST',
        headers: { origin: host, 'Content-Type': 'application/json', cookie },
        body: JSON.stringify(body),
      })
    const initial = await (await fetch(url + '/api/state')).json()
    assert.equal(initial.admin, false)
    assert.equal(JSON.stringify(initial).includes(password), false)
    if (existsSync('dist/index.html'))
      for (const route of [
        '/',
        '/admin',
        '/match/tigers-eagles',
        '/overlay/tigers-eagles',
        '/manifest.webmanifest',
        '/sw.js',
        '/icon-192.png',
        '/icon-512.png',
      ]) {
        const res = await fetch(url + route)
        assert.equal(res.status, 200, route)
        await res.text()
      }
    assert.equal((await fetch(url + '/api/export')).status, 401)
    const viewer = await fetch(url + '/api/public', { headers: { origin: 'https://vpl.vercel.app' } })
    assert.equal(viewer.headers.get('access-control-allow-origin'), '*')
    assert.equal(viewer.headers.has('access-control-allow-credentials'), false)
    assert.deepEqual(await viewer.json(), initial)
    const packet = {
      key: uid(),
      revision: 0,
      command: { op: 'event', id: 'tigers-eagles', event: dot(6) },
    }
    assert.equal((await post('command', packet)).status, 401)
    assert.equal((await post('login', { password }, '', 'http://localhost:3001')).status, 403)
    assert.equal((await post('login', { password: 'incorrect' })).status, 401)
    const auth = await post('login', { password })
    assert.equal(auth.status, 200)
    const authHeader = auth.headers.get('set-cookie')
    assert.match(authHeader, /HttpOnly/)
    assert.match(authHeader, /SameSite=Strict/)
    const cookie = authHeader.split(';')[0]
    assert.equal(
      (await post('command', { ...packet, command: { ...packet.command, event: dot(9) } }, cookie)).status,
      400,
    )
    for (const transport of ['websocket', 'polling']) {
      const client = io(url, {
        transports: [transport],
        extraHeaders: { origin: 'https://vpl.vercel.app' },
        forceNew: true,
        reconnection: false,
      })
      clients.push(client)
      assert.deepEqual(await once(client, 'revision'), [0])
      assert.equal(await client.timeout(2000).emitWithAck('latency'), 0)
    }
    const safe = await fetch(url + '/api/public', { headers: { cookie } })
    assert.equal((await safe.json()).admin, false)
    assert.equal((await fetch(url + '/api/state')).headers.get('access-control-allow-origin'), null)
    const changes = clients.map((client) => once(client, 'change'))
    const started = performance.now()
    const changed = await post('command', packet, cookie)
    assert.equal(changed.status, 200)
    const updates = await Promise.all(changes)
    t.diagnostic(
      'Local HTTP request through receipt on both sockets: ' +
        (performance.now() - started).toFixed(1) +
        ' ms',
    )
    for (const [patch] of updates) {
      assert.equal(patch.key, packet.key)
      assert.equal(patch.revision, 1)
      assert.deepEqual(patch.command, packet.command)
    }
    const replay = await (await post('command', packet, cookie)).json()
    assert.equal(replay.duplicate, true)
    assert.equal((await post('command', { ...packet, key: uid() }, cookie)).status, 409)
    const video = { op: 'video', id: 'tigers-eagles', video: { youtube: 'AaBbCcDd123', on: true } }
    const signal = once(clients[0], 'change')
    assert.equal((await post('command', { key: uid(), revision: 1, command: video }, cookie)).status, 200)
    assert.deepEqual((await signal)[0].command, video)
    assert.equal((await fetch(url + '/api/export', { headers: { cookie } })).status, 200)
    await post('logout', {}, cookie)
    assert.equal((await post('command', packet, cookie)).status, 401)
    clients.forEach((x) => x.disconnect())
    await app.close()
    app = await service({ ...config, seed: false })
    url = await listen()
    const { state } = await (await fetch(url + '/api/state')).json()
    assert.equal(state.revision, 2)
    assert.equal(score(state, state.matches[0]).i.runs, 148)
    assert.equal(state.matches[0].video.on, true)
  },
)
