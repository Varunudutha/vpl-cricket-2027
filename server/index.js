import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import compression from 'compression'
import { Server } from 'socket.io'
import { createServer } from 'node:http'
import { sqliteStore, postgresStore } from './storage.js'
import { randomBytes, scryptSync, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { apply, blank } from '../shared/engine.js'
import { demo } from '../shared/demo.js'
import { request, newTournament } from '../shared/schema.js'

const hash = promisify(scrypt)
const hours = 12
export async function service({ databaseUrl, password, origin, file, seed = false, proxy = 0 }) {
  if (!password || password.length < 12 || password.length > 128)
    throw Error('Set ADMIN_PASSWORD to a unique 12–128 character password.')
  const url = new URL(origin)
  if (
    url.origin !== origin ||
    (url.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(url.hostname))
  )
    throw Error('PUBLIC_ORIGIN must be the exact HTTPS origin, without a trailing slash.')
  const secure = url.protocol === 'https:'
  const salt = randomBytes(32),
    target = scryptSync(password, salt, 64)
  const sessions = new Map()
  const app = express(),
    http = createServer(app)
  const io = new Server(http, {
    maxHttpBufferSize: 2048,
    serveClient: false,
    cors: { origin: '*', credentials: false },
    pingInterval: 12000,
    pingTimeout: 9000,
  })
  const initial = seed ? demo() : blank()
  const db = databaseUrl ? await postgresStore(databaseUrl, initial) : sqliteStore(file, initial)
  const books = new Map([['main', await db.load()]])
  for (const id of await db.list()) books.set(id, await db.load(id))
  const directory = () => Array.from(books, ([id, t]) => ({ id, title: t.title }))
  const taken = (title, except) =>
    directory().some((x) => x.id !== except && x.title.toLowerCase() === title.toLowerCase())
  const room = (id) => 'cup:' + id
  let writes = Promise.resolve()
  app.set('trust proxy', proxy)
  app.disable('x-powered-by')
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          'frame-src': ["'self'", 'https://www.youtube-nocookie.com'],
          'img-src': ["'self'", 'data:', 'blob:'],
          'connect-src': ["'self'", origin.replace(/^http/, 'ws')],
          'upgrade-insecure-requests': secure ? [] : null,
        },
      },
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: secure ? undefined : false,
    }),
    compression(),
  )
  const token = (req) => req.headers.cookie?.match(/(?:^|;\s*)vpl=([a-f0-9]{64})(?:;|$)/)?.[1]
  const authorized = (req) => (sessions.get(token(req)) || 0) > Date.now()
  const auth = (req, res, next) =>
    authorized(req) ? next() : res.status(401).json({ error: 'Sign in to the scoring desk.' })
  app.use(
    '/api',
    (req, res, next) => {
      res.set('Cache-Control', 'no-store')
      if (req.method === 'POST' && (req.get('origin') !== origin || !req.is('application/json')))
        return res.status(403).json({ error: 'Check PUBLIC_ORIGIN and use the exact website address.' })
      next()
    },
    express.json({ limit: '64kb' }),
  )
  app.use(['/api/health', '/api/public'], (req, res, next) => {
    res.set({ 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' })
    next()
  })
  app.use(['/api/state', '/api/public', '/api/health', '/api/export', '/api/command'], (req, res, next) => {
    req.cup = req.query.cup ?? 'main'
    if (!books.has(req.cup)) return res.status(404).json({ error: 'Tournament not found.' })
    next()
  })
  const view = (cup, admin) => ({ cup, cups: directory(), state: books.get(cup), admin })
  app.get('/api/public', (req, res) => res.json(view(req.cup, false)))
  app.get('/api/health', (req, res) =>
    res.json({ ok: true, cup: req.cup, revision: books.get(req.cup).revision }),
  )
  app.get('/api/state', (req, res) => res.json(view(req.cup, authorized(req))))
  app.post(
    '/api/login',
    rateLimit({
      windowMs: 600000,
      limit: 10,
      skipSuccessfulRequests: true,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      message: { error: 'Too many attempts. Try again in ten minutes.' },
    }),
    async (req, res) => {
      const input = req.body?.password
      if (
        typeof input !== 'string' ||
        input.length > 128 ||
        !timingSafeEqual(target, await hash(input, salt, 64))
      )
        return res.status(401).json({ error: 'Incorrect password.' })
      for (const [key, exp] of sessions) if (exp <= Date.now()) sessions.delete(key)
      sessions.delete(token(req))
      const key = randomBytes(32).toString('hex')
      sessions.set(key, Date.now() + hours * 3600000)
      res
        .cookie('vpl', key, { httpOnly: true, sameSite: 'strict', secure, maxAge: hours * 3600000 })
        .json({ ok: true })
    },
  )
  app.post('/api/logout', (req, res) => {
    sessions.delete(token(req))
    res.clearCookie('vpl', { httpOnly: true, secure, sameSite: 'strict' }).json({ ok: true })
  })
  app.get('/api/export', auth, (req, res) =>
    res.attachment('vpl-' + req.cup + '-backup.json').json(books.get(req.cup)),
  )
  function serialize(handler) {
    return (req, res, next) => {
      const job = writes.then(() =>
        authorized(req) ? handler(req, res) : res.status(401).json({ error: 'Sign in again.' }),
      )
      writes = job.catch(() => {})
      return job.catch(next)
    }
  }
  app.post(
    '/api/tournaments',
    auth,
    serialize(async (req, res) => {
      const parsed = newTournament.safeParse(req.body)
      if (!parsed.success)
        return res.status(400).json({ error: 'Enter a tournament name of 1–50 characters.' })
      const { id, title } = parsed.data
      if (books.get(id)?.title === title) return res.json({ id, title })
      if (books.has(id) || taken(title))
        return res.status(409).json({ error: 'Choose a different tournament name.' })
      const state = { ...blank(), title }
      try {
        await db.create(id, state)
      } catch (error) {
        if (!(await db.list()).includes(id)) throw error
        books.set(id, await db.load(id))
        if (books.get(id).title !== title) throw error
      }
      if (!books.has(id)) books.set(id, state)
      io.emit('cups', directory())
      res.status(201).json({ id, title })
    }),
  )
  app.post('/api/command', auth, serialize(commit))
  async function commit(req, res) {
    const cup = req.cup,
      state = books.get(cup)
    const parsed = request.safeParse(req.body)
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      return res.status(400).json({ error: issue.path.join(' · ') + ' — ' + issue.message })
    }
    const { key, revision, command: c } = parsed.data
    if ((parsed.data.cup ?? 'main') !== cup)
      return res.status(409).json({ error: 'Check the selected tournament.' })
    if (revision !== state.revision && (await db.seen(key, cup)))
      return res.json({ revision: state.revision, duplicate: true })
    if (revision !== state.revision)
      return res
        .status(409)
        .json({ error: 'Another edit was saved first. Check the updated score before retrying.' })
    let next
    try {
      next = apply(state, c)
    } catch (e) {
      return res.status(422).json({ error: e.message })
    }
    if (next.title !== state.title && taken(next.title, cup))
      return res.status(409).json({ error: 'Choose a different tournament name.' })
    let saved
    try {
      saved = await db.save(next, key, c, cup)
    } catch (error) {
      // A network failure can occur after Postgres commits. Reconcile before retrying.
      await reload(cup)
      throw error
    }
    if (!saved) {
      await reload(cup)
      if (await db.seen(key, cup)) return res.json({ revision: books.get(cup).revision, duplicate: true })
      return res.status(409).json({ error: 'Score changed. Review the current score before retrying.' })
    }
    books.set(cup, next)
    if (state.title !== next.title) io.emit('cups', directory())
    const patch = {
      cup,
      revision: next.revision,
      key,
      ...(['event', 'undo', 'video'].includes(c.op) ? { command: c } : { state: next }),
    }
    io.to(room(cup)).emit('change', patch)
    res.json(patch)
  }
  async function reload(cup) {
    const updated = await db.load(cup)
    if (updated.revision !== books.get(cup).revision) {
      books.set(cup, updated)
      io.to(room(cup)).emit('change', { cup, revision: updated.revision, state: updated })
      io.emit('cups', directory())
    }
  }
  io.on('connection', (socket) => {
    const cup = socket.handshake.auth?.cup ?? 'main'
    if (!books.has(cup)) return socket.disconnect(true)
    socket.join(room(cup))
    socket.emit('cups', directory())
    socket.emit('revision', books.get(cup).revision)
    let lastProbe = 0
    socket.on('latency', (ack) => {
      if (typeof ack !== 'function' || Date.now() - lastProbe < 150) return
      lastProbe = Date.now()
      ack(books.get(cup).revision)
    })
  })
  app.use('/api', (req, res) => res.status(404).json({ error: 'Unknown endpoint' }))
  const dist = fileURLToPath(new URL('../dist/', import.meta.url))
  app.use(
    express.static(dist, {
      setHeaders(res, path) {
        res.setHeader(
          'Cache-Control',
          path.includes('/assets/') ? 'public,max-age=31536000,immutable' : 'no-cache',
        )
      },
    }),
  )
  app.get(['/', '/match/:id', '/overlay/:id', '/admin'], (req, res) =>
    res.sendFile(resolve(dist, 'index.html')),
  )
  app.use((err, req, res, next) => {
    const status = err.status || 500
    if (status === 500) console.error('Request failed', err.code || err.name)
    res.status(status).json({
      error: status === 500 ? 'Storage error. Check server logs before retrying.' : 'Invalid request.',
    })
  })
  return {
    http,
    close: async () => {
      io.close()
      await writes
      await db.close()
    },
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const e = process.env,
    port = Number(e.PORT || 3000)
  if ((e.RENDER || e.RENDER_EXTERNAL_URL) && !e.DATABASE_URL)
    throw Error('Set DATABASE_URL before deploying on Render.')
  const server = await service({
    databaseUrl: e.DATABASE_URL,
    password: e.ADMIN_PASSWORD,
    origin: e.PUBLIC_ORIGIN || e.RENDER_EXTERNAL_URL || 'http://localhost:' + port,
    proxy: Number(e.TRUST_PROXY || 0),
    file: resolve(e.DB_FILE || 'data/vpl.db'),
    seed: e.DEMO_SEED === '1',
  })
  server.http.listen(
    port,
    e.HOST || (e.RENDER_EXTERNAL_URL || e.PUBLIC_ORIGIN?.startsWith('https:') ? '0.0.0.0' : '127.0.0.1'),
    () => console.log('VPL listening on port ' + port),
  )
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close())
}
