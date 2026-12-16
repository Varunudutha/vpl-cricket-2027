import React, { useEffect, useState } from 'react'
import { LogOut, Plus, LockKeyhole, Pencil, Trash2, Download, Shuffle } from 'lucide-react'
import { motion } from 'framer-motion'
import { get, uid } from '../shared/engine.js'
import { mascots } from './mascots.js'
import { stages, roles } from '../shared/schema.js'
import { Choice, Field, Crest, Tabs, Modal, date } from './ui.jsx'
import { Scorer, Broadcast } from './Scorer.jsx'
import { DrawResults } from './Tournament.jsx'

const makePlayer = (n = 11) => ({
  id: uid(),
  name: '',
  role: n === 4 ? 'WK' : n < 4 ? 'Batter' : n < 8 ? 'All-Rounder' : 'Bowler',
})
function newTeam() {
  const players = Array.from({ length: 11 }, (_, n) => makePlayer(n))
  return {
    id: uid(),
    name: '',
    code: '',
    ward: '',
    logo: '',
    color: '#06b6d4',
    players,
    captain: players[0].id,
    keeper: players[4].id,
  }
}
async function logoFor(file) {
  if (!file || file.size > 5000000 || !['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    throw Error('Choose a PNG, WebP or JPEG under 5 MB.')
  const img = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ratio = 128 / Math.max(img.width, img.height),
    w = ratio * img.width,
    h = ratio * img.height
  canvas.getContext('2d').drawImage(img, (128 - w) / 2, (128 - h) / 2, w, h)
  img.close()
  const logo = canvas.toDataURL('image/webp', 0.82)
  if (logo.length > 45000) throw Error('Use a simpler or smaller logo.')
  return logo
}
function TeamEditor({ initial, close, run, alert }) {
  const [v, set] = useState(initial),
    [loading, load] = useState(false)
  const patch = (p) => set((old) => ({ ...old, ...p }))
  const options = v.players.map((p, n) => [p.id, p.name || 'Player ' + (n + 1)])
  return (
    <Modal title={initial.name || 'Register team'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run({ op: 'team', team: v })) close()
        }}
      >
        <Field
          label="Team name"
          required
          maxLength={50}
          value={v.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <div className="grid grid-cols-2 gap-3">
          <Field
            label="Code · 2–5 letters or digits"
            required
            pattern="[A-Z0-9]{2,5}"
            maxLength={5}
            value={v.code}
            onChange={(e) => patch({ code: e.target.value.toUpperCase() })}
          />
          <Field
            label="Ward / area"
            required
            value={v.ward}
            maxLength={50}
            onChange={(e) => patch({ ward: e.target.value })}
          />
        </div>
        <div className="flex items-center gap-3">
          <Crest team={v} size={54} />
          <Field
            label="Colour"
            type="color"
            value={v.color}
            onChange={(e) => patch({ color: e.target.value })}
          />
          <Field
            label="Crest"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              load(true)
              try {
                patch({ logo: await logoFor(e.target.files[0]) })
              } catch (err) {
                alert(err.message)
              } finally {
                load(false)
              }
            }}
          />
        </div>
        <div className="picker" aria-label="Team crests">
          {Object.keys(mascots).map((name) => (
            <button
              type="button"
              key={name}
              disabled={loading}
              aria-label={'Use ' + name + ' crest'}
              onClick={async () => {
                load(true)
                try {
                  const response = await fetch('/teams/' + name + '.webp')
                  if (!response.ok) throw Error('Crest unavailable')
                  patch({ logo: await logoFor(await response.blob()) })
                } catch (err) {
                  alert(err.message)
                } finally {
                  load(false)
                }
              }}
            >
              <img src={'/teams/' + name + '.webp'} alt="" />
            </button>
          ))}
        </div>
        {v.logo && (
          <button type="button" className="text-btn" onClick={() => patch({ logo: '' })}>
            Use automatic crest
          </button>
        )}
        <h3>Squad · {v.players.length} players</h3>
        {v.players.map((p, n) => {
          const edit = (o) => patch({ players: v.players.map((q) => (p.id === q.id ? { ...q, ...o } : q)) })
          return (
            <div className="playeredit" key={p.id}>
              <input
                aria-label={'Player ' + (n + 1)}
                required
                maxLength={50}
                placeholder={'Player ' + (n + 1)}
                value={p.name}
                onChange={(e) => edit({ name: e.target.value })}
              />
              <select aria-label="Role" value={p.role} onChange={(e) => edit({ role: e.target.value })}>
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
              {v.players.length > 11 && (
                <button
                  type="button"
                  aria-label="Remove player"
                  disabled={[v.captain, v.keeper].includes(p.id)}
                  onClick={() => patch({ players: v.players.filter((q) => q.id !== p.id) })}
                >
                  <Trash2 size={17} />
                </button>
              )}
            </div>
          )
        })}
        {v.players.length < 15 && (
          <button
            className="btn"
            type="button"
            onClick={() => patch({ players: [...v.players, makePlayer()] })}
          >
            Add player
          </button>
        )}
        <Choice
          label="Captain"
          items={options}
          value={v.captain}
          change={(captain) => patch({ captain })}
        />
        <Choice
          label="Wicketkeeper"
          items={options}
          value={v.keeper}
          change={(keeper) => patch({ keeper })}
        />
        <button className="btn primary" disabled={loading}>
          Save squad
        </button>
      </form>
    </Modal>
  )
}
function Setup({ t, run, alert, reset }) {
  const [edit, show] = useState(null),
    [title, type] = useState(t.title)
  return (
    <div className="stack">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          run({ op: 'title', title })
        }}
      >
        <Field
          label="Tournament name"
          required
          value={title}
          maxLength={50}
          onChange={(e) => type(e.target.value)}
        />
        <button className="btn">Save title</button>
      </form>
      <div className="row">
        <h2>Teams · {t.teams.length}/8</h2>
        {t.teams.length < 8 && (
          <button className="btn primary" onClick={() => show(newTeam())}>
            <Plus size={18} />
            Team
          </button>
        )}
      </div>
      <small>
        Check names, captain and keeper before the first ball. Squads lock when a team starts play.
      </small>
      {t.teams.map((x) => {
        const used = t.matches.filter((m) => [m.a, m.b].includes(x.id))
        return (
          <div className="row card inset" key={x.id}>
            <Crest team={x} />
            <div className="flex-1">
              {x.name}
              <small>{x.ward}</small>
            </div>
            {used.some((m) => m.events.length) ? (
              <small>Locked</small>
            ) : (
              <button aria-label={'Edit ' + x.name} onClick={() => show(x)}>
                <Pencil size={18} />
              </button>
            )}
            {!used.length && !t.draw && (
              <button
                aria-label="Delete team"
                onClick={() => confirm('Remove ' + x.name + '?') && run({ op: 'removeTeam', id: x.id })}
              >
                <Trash2 size={18} />
              </button>
            )}
          </div>
        )
      })}
      {edit && <TeamEditor initial={edit} close={() => show(null)} {...{ run, alert }} />}
      {!__PRACTICE__ && (
        <a href="/api/export" className="btn" download>
          <Download size={18} />
          Download backup
        </a>
      )}
      {t.demo && (
        <button
          className="btn"
          onClick={() =>
            confirm('Clear the entire sample tournament, including edits?') && run({ op: 'clearDemo' })
          }
        >
          Clear practice tournament
        </button>
      )}
      {__PRACTICE__ && (
        <button
          className="btn"
          onClick={() => confirm('Replace all practice edits with the original sample?') && reset()}
        >
          Restore sample matches
        </button>
      )}
    </div>
  )
}
const defaults = { overs: 20, venue: 'Village Cricket Ground', when: '2027-01-10T09:00' }
function Schedule({ v, patch }) {
  return (
    <>
      <Field
        label="Match time · IST"
        required
        type="datetime-local"
        value={v.when}
        onChange={(e) => patch({ when: e.target.value })}
      />
      <Field
        label="Venue"
        required
        maxLength={50}
        value={v.venue}
        onChange={(e) => patch({ venue: e.target.value })}
      />
      <Field
        label="Overs per side"
        required
        type="number"
        min="1"
        max="50"
        value={v.overs}
        onChange={(e) => patch({ overs: e.target.value === '' ? '' : +e.target.value })}
      />
    </>
  )
}
function Builder({ t, run, scores, select }) {
  const fresh = () => ({
    ...defaults,
    id: uid(),
    a: t.teams[0]?.id || '',
    b: t.teams[1]?.id || '',
    stage: 'League',
  })
  const [v, set] = useState(fresh)
  const options = t.teams.map((x) => [x.id, x.name])
  const patch = (p) => set({ ...v, ...p })
  const editing = get(t.matches, v.id)
  const previous = v.stage === 'Final' ? 'Semifinal' : v.stage === 'Semifinal' ? 'Quarterfinal' : null
  const qualified = previous
    ? [
        ...t.matches.filter((m) => m.stage === previous).map((m) => scores[m.id]?.winner?.name),
        previous === 'Quarterfinal' && get(t.teams, t.draw?.bye)?.name,
      ].filter(Boolean)
    : []
  if (t.teams.length < 2) return <p>Register at least two teams in Setup.</p>
  return (
    <div className="stack">
      <form
        className="card inset stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (await run({ op: 'fixture', fixture: v })) {
            select(v.id)
            set(fresh())
          }
        }}
      >
        <h2>{editing ? 'Edit fixture' : 'New fixture'}</h2>
        <Choice label="Stage" value={v.stage} items={stages} change={(stage) => patch({ stage })} />
        {qualified.length > 0 && <p className="help">Advancing teams · {qualified.join(', ')}</p>}
        {['a', 'b'].map((k) => (
          <Choice
            key={k}
            label={'Team ' + k.toUpperCase()}
            value={v[k]}
            items={options}
            change={(id) => patch({ [k]: id })}
          />
        ))}
        <Schedule {...{ v, patch }} />
        <button className="btn primary" disabled={v.a === v.b}>
          {editing ? 'Save changes' : 'Create fixture'}
        </button>
        {editing && (
          <button type="button" onClick={() => set(fresh())}>
            Cancel edit
          </button>
        )}
      </form>
      <h3>Unstarted fixtures</h3>
      {t.matches
        .filter((m) => !m.events.length)
        .map((m) => (
          <div key={m.id} className="row card inset">
            <div>
              {m.stage} · {get(t.teams, m.a).code} vs {get(t.teams, m.b).code}
              <small>{date(m.when)}</small>
            </div>
            <button
              className="btn"
              onClick={() => {
                const { events, video, ...f } = m
                set(f)
                window.scrollTo(0, 0)
              }}
            >
              Edit
            </button>
            <button
              aria-label="Remove fixture"
              onClick={async () => {
                if (
                  confirm('Remove fixture?') &&
                  (await run({ op: 'cancel', id: m.id })) &&
                  editing?.id === m.id
                )
                  set(fresh())
              }}
            >
              <Trash2 size={18} />
            </button>
          </div>
        ))}
    </div>
  )
}
function Draw({ t, run }) {
  const [v, set] = useState(defaults),
    [spin, play] = useState(false),
    [shown, finish] = useState(false)
  useEffect(() => {
    if (spin && t.draw) {
      const timer = setTimeout(() => {
        play(false)
        finish(true)
      }, 3000)
      return () => clearTimeout(timer)
    }
  }, [spin, t.draw])
  if (!spin && t.draw) return <DrawResults t={t} animate={shown} />
  return (
    <form
      className="card stack inset"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!confirm('Draw all quarterfinals now? The result will be recorded.')) return
        play(true)
        if (!(await run({ op: 'draw', ...v }))) play(false)
      }}
    >
      <h2>Chitti draw</h2>
      <p className="help">
        Seven teams draw three pairs and one bye. Eight teams draw four pairs. Adjust individual times in
        Fixtures after the draw.
      </p>
      <motion.div
        className="wheel"
        animate={{ rotate: spin ? 1440 : 0 }}
        transition={{ duration: 3, ease: 'easeInOut' }}
      >
        {t.teams.map((x, j) => (
          <span
            key={x.id}
            style={{ transform: 'rotate(' + (360 * j) / t.teams.length + 'deg) translateY(-92px)' }}
          >
            {x.code}
          </span>
        ))}
        <Shuffle size={42} />
      </motion.div>
      {!spin && (
        <>
          <Schedule v={v} patch={(p) => set({ ...v, ...p })} />
          <button className="btn primary" disabled={t.teams.length < 7}>
            {t.teams.length < 7 ? 'Register 7 or 8 teams' : 'Spin & draw'}
          </button>
        </>
      )}
    </form>
  )
}
export function Admin(props) {
  const { t, m, s, select, scores, run, admin, pending, connected, error } = props
  const [tab, change] = useState(!t.teams.length ? 'Setup' : !m ? 'Fixtures' : 'Score')
  const items = ['Score', 'Broadcast', 'Fixtures', 'Chitti', 'Setup']
  if (!admin)
    return (
      <form
        className="card inset stack login"
        onSubmit={(e) => {
          e.preventDefault()
          run({ op: 'login', password: e.target.password.value })
        }}
      >
        <h2>Scorer sign in</h2>
        <Field
          label="Tournament password"
          name="password"
          autoComplete="current-password"
          required
          type="password"
        />
        <button className="btn primary" disabled={pending || !connected}>
          <LockKeyhole size={16} />
          Sign in
        </button>
      </form>
    )
  return (
    <div className="desk stack">
      <div className="row">
        <h1>Scorer desk</h1>
        {!__PRACTICE__ && (
          <button className="btn" onClick={() => run({ op: 'logout' })}>
            <LogOut size={16} />
            Sign out
          </button>
        )}
      </div>
      {__PRACTICE__ && <small>Practice mode · Changes stay in this browser.</small>}
      <Tabs items={items} value={tab} onChange={change} />
      {['Score', 'Broadcast'].includes(tab) && m && (
        <Choice
          label="Match"
          value={m.id}
          items={t.matches.map((x) => [
            x.id,
            get(t.teams, x.a).code +
              ' v ' +
              get(t.teams, x.b).code +
              ' · ' +
              x.stage +
              ' · ' +
              date(x.when) +
              ' · ' +
              scores[x.id].status,
          ])}
          change={select}
        />
      )}
      <fieldset disabled={pending || !connected}>
        {tab === 'Score' && <Scorer {...props} key={m?.id + '-' + m?.events.length} />}
        {tab === 'Broadcast' && <Broadcast {...props} key={m?.id} />}
        {tab === 'Fixtures' && <Builder {...props} />}
        {tab === 'Chitti' && <Draw {...props} />}
        {tab === 'Setup' && <Setup {...props} />}
      </fieldset>
    </div>
  )
}
