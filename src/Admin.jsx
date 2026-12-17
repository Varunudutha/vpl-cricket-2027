import React, { useState } from 'react'
import { LogOut, Plus, LockKeyhole, Pencil, Trash2, Download } from 'lucide-react'
import { get, uid, protectedPlayers } from '../shared/engine.js'
import { mascots, nextCrest, autoCrests } from '../shared/mascots.js'
import { stages, roles } from '../shared/schema.js'
import { Choice, Field, Crest, Tabs, Modal, date } from './ui.jsx'
import { withCup, activeCup } from './links.js'
import { Honours } from './Honours.jsx'
import { Scorer, Broadcast } from './Scorer.jsx'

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
function TeamEditor({ initial, close, run, alert, t }) {
  const [v, set] = useState(initial),
    [loading, load] = useState(false)
  const [originalRevision] = useState(t.revision)
  const [removed, mark] = useState('')
  const [replacement, focusReplacement] = useState('')
  const previewName = v.logo || nextCrest(t.teams, v)
  const assigned = autoCrests(t.teams)
  const taken = new Set(t.teams.filter((x) => x.id !== v.id).map((x) => assigned.get(x.id) || x.logo))
  function deletePlayer(p, index) {
    const needsReplacement = v.players.length === 11
    const label = p.name || 'Player ' + (index + 1)
    if (
      p.name &&
      !confirm(
        'Remove ' +
          label +
          ' from this squad? ' +
          (needsReplacement ? 'Enter a replacement before saving.' : 'Changes apply when you save.'),
      )
    )
      return
    const players = v.players.slice()
    const substitute = needsReplacement ? makePlayer(index) : null
    if (substitute) {
      substitute.role = p.role
      players[index] = substitute
      focusReplacement(substitute.id)
    } else players.splice(index, 1)
    patch({
      players,
      ...(v.captain === p.id ? { captain: '' } : {}),
      ...(v.keeper === p.id ? { keeper: '' } : {}),
    })
    mark(
      label +
        ' removed. ' +
        (needsReplacement ? 'Enter a replacement to keep 11 players. ' : '') +
        'Save the squad to confirm.',
    )
  }
  const patch = (p) => set((old) => ({ ...old, ...p }))
  const options = v.players.map((p, n) => [p.id, p.name || 'Player ' + (n + 1)])
  return (
    <Modal title={initial.name || 'Register team'} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault()
          if (
            t.revision !== originalRevision &&
            JSON.stringify(get(t.teams, v.id)) !== JSON.stringify(initial) &&
            initial.name
          )
            return alert('This squad changed. Reopen it before editing.')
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
        <div className="crest-editor">
          <Crest team={v} size={54} override={previewName} />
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
        <small>
          {!v.logo
            ? 'Automatic crest · ' + previewName
            : 'Selected crest · ' + (v.logo.startsWith('data:') ? 'custom upload' : v.logo)}
          . Dimmed crests belong to another team.
        </small>
        <div className="picker" aria-label="Team crests">
          {Object.keys(mascots).map((name) => (
            <button
              type="button"
              key={name}
              disabled={loading || taken.has(name)}
              aria-pressed={previewName === name}
              aria-label={'Use ' + name + ' crest'}
              onClick={() => patch({ logo: name })}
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
        <small>Keep 11–15 players. With 11, deleting a player opens a replacement slot.</small>
        {removed && <small role="status">{removed}</small>}
        {v.players.map((p, n) => {
          const edit = (o) => patch({ players: v.players.map((q) => (p.id === q.id ? { ...q, ...o } : q)) })
          return (
            <div className="playeredit" key={p.id}>
              <input
                autoFocus={p.id === replacement}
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
              <button
                type="button"
                className="player-delete"
                aria-label={'Delete player ' + (p.name || n + 1)}
                onClick={() => deletePlayer(p, n)}
              >
                <Trash2 size={18} />
              </button>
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
          items={v.captain ? options : [['', 'Choose new captain'], ...options]}
          required
          value={v.captain}
          change={(captain) => patch({ captain })}
        />
        <Choice
          label="Wicketkeeper"
          items={v.keeper ? options : [['', 'Choose new keeper'], ...options]}
          required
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
function TeamRemoval({ team, t, run, close }) {
  const [code, setCode] = useState('')
  const linked = t.matches.filter((m) => m.a === team.id || m.b === team.id)
  const blocked = linked.some((m) => m.events.length)
  return (
    <Modal title={'Delete ' + team.name + '?'} close={close}>
      {blocked ? (
        <p className="help">
          This team has started a match. Its squad and scorecards are protected. You can still remove unused
          reserves under Players.
        </p>
      ) : (
        <p>
          Remove all {team.players.length} players{linked.length ? ' and the scheduled fixtures below' : ''}{' '}
          from this tournament. This cannot be undone.
        </p>
      )}
      {linked.length > 0 && (
        <div className="stack">
          {linked.map((m) => (
            <div className="review-line" key={m.id}>
              <strong>
                {get(t.teams, m.a).code} v {get(t.teams, m.b).code}
              </strong>
              <small>
                {m.stage} · {date(m.when)} · {m.events.length ? 'Protected' : 'Scheduled'}
              </small>
            </div>
          ))}
        </div>
      )}
      {!blocked && (
        <>
          {t.draw?.order.includes(team.id) && (
            <small>This also clears the legacy pairing record. Other fixtures are kept.</small>
          )}
          <Field
            label={'Type ' + team.code + ' to confirm'}
            value={code}
            autoComplete="off"
            onChange={(e) => setCode(e.target.value)}
          />
          <button
            className="btn crimson"
            disabled={code.trim() !== team.code}
            onClick={async () => {
              if (await run({ op: 'removeTeam', id: team.id, fixtures: linked.map((m) => m.id) })) close()
            }}
          >
            <Trash2 size={18} />{' '}
            {linked.length
              ? 'Delete team and ' + linked.length + ' fixture' + (linked.length > 1 ? 's' : '')
              : 'Delete team'}
          </button>
        </>
      )}
      <button className="btn" onClick={close}>
        {blocked ? 'Close details' : 'Cancel'}
      </button>
    </Modal>
  )
}
function SquadReview({ team, t, close, run }) {
  const locked = protectedPlayers(t, team.id)
  const [remove, confirmPlayer] = useState('')
  return (
    <Modal title={team.name + ' · Players'} close={close}>
      <small>Players who appeared in a playing XI are protected. You can delete unused reserves.</small>
      {team.players.map((p) => (
        <div className="review-line" key={p.id}>
          <div className="row">
            <div>
              <strong>{p.name}</strong>
              <small>
                {p.role}
                {p.id === team.captain ? ' · Captain' : ''}
                {p.id === team.keeper ? ' · Keeper' : ''}
              </small>
            </div>
            {locked.has(p.id) || team.players.length <= 11 || [team.captain, team.keeper].includes(p.id) ? (
              <small className="protected">
                <LockKeyhole size={14} /> Playing XI
              </small>
            ) : (
              <button
                type="button"
                className="btn delete-control"
                aria-label={'Delete ' + p.name}
                onClick={() => confirmPlayer(p.id)}
              >
                <Trash2 size={16} />
                Delete
              </button>
            )}
          </div>
          {remove === p.id && (
            <div className="stack">
              <p>
                Remove {p.name} from {team.name}?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button className="btn" onClick={() => confirmPlayer('')}>
                  Cancel
                </button>
                <button
                  className="btn crimson"
                  onClick={async () => {
                    if (await run({ op: 'removeReserve', id: team.id, player: p.id })) confirmPlayer('')
                  }}
                >
                  Delete player
                </button>
              </div>
            </div>
          )}
        </div>
      ))}
    </Modal>
  )
}

function Setup({ t, run, alert, reset, scores }) {
  const [edit, show] = useState(null),
    [title, type] = useState(t.title),
    [deleting, remove] = useState('')
  const target = get(t.teams, deleting)
  return (
    <div className="stack">
      <Honours {...{ t, scores, run }} />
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
        Each team gets its own crest automatically. Choose Players to edit the squad or remove an unused
        reserve.
      </small>
      {t.teams.map((x) => {
        const protectedCount = protectedPlayers(t, x.id).size
        return (
          <section className="card inset stack team-admin" key={x.id}>
            <div className="flex gap-3 items-center">
              <Crest team={x} size={55} />
              <div className="grow min-w-0">
                <h3>{x.name}</h3>
                <small>
                  {x.ward} · {x.players.length} players
                  {protectedCount ? ' · ' + protectedCount + ' protected' : ''}
                </small>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button className="btn" onClick={() => show(x)} aria-label={'Players for ' + x.name}>
                <Pencil size={16} />
                Players
              </button>
              <button
                className="btn delete-control"
                aria-label={'Delete team ' + x.name}
                onClick={() => remove(x.id)}
              >
                <Trash2 size={16} />
                Delete team
              </button>
            </div>
          </section>
        )
      })}
      {target && <TeamRemoval key={t.revision} team={target} {...{ run, t }} close={() => remove('')} />}
      {edit &&
        (protectedPlayers(t, edit.id).size ? (
          <SquadReview team={get(t.teams, edit.id)} {...{ t, run }} close={() => show(null)} />
        ) : (
          <TeamEditor initial={edit} close={() => show(null)} {...{ t, run, alert }} />
        ))}
      {!__PRACTICE__ && (
        <a href={withCup('/api/export')} className="btn" download>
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
      {__PRACTICE__ && activeCup === 'main' && (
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
const defaults = {
  overs: 20,
  venue: 'Village Cricket Ground',
  when:
    activeCup === 'main'
      ? '2027-01-10T09:00'
      : new Date(Date.now() + 19800000).toISOString().slice(0, 10) + 'T09:00',
}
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
export function Admin(props) {
  const { t, m, s, select, scores, run, admin, pending, connected, error } = props
  const [tab, change] = useState(!t.teams.length ? 'Setup' : !m ? 'Fixtures' : 'Score')
  const items = ['Score', 'Broadcast', 'Fixtures', 'Setup']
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
        {tab === 'Setup' && <Setup {...props} />}
      </fieldset>
    </div>
  )
}
