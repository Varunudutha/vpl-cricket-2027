import React, { useState } from 'react'
import { Undo2, ArrowLeftRight, Video, Copy, ExternalLink } from 'lucide-react'
import {
  get,
  person,
  ov,
  dot,
  fieldRequired,
  possible,
  incoming,
  total,
  youtubeID,
  isNB,
  legal,
} from '../shared/engine.js'
import { Choice, Modal, Field, link, ThisOver, Figures, Crest } from './ui.jsx'
import { equation } from './Match.jsx'
const options = (team, ids) => ids.map((id) => [id, person(team, id)])
function Open({ m, s, t, send }) {
  const a = get(t.teams, m.a),
    b = get(t.teams, m.b),
    first = m.events[0]
  const xi = (x) => [...new Set([x.captain, x.keeper, ...x.players.map((p) => p.id)])].slice(0, 11)
  const [batId, choose] = useState(s.i?.field.id || a.id),
    [line, set] = useState({ [a.id]: first?.xiA || xi(a), [b.id]: first?.xiB || xi(b) })
  const bat = batId === a.id ? a : b,
    field = bat === a ? b : a
  const [on, strike] = useState(''),
    [off, second] = useState(''),
    [bowler, bowl] = useState('')
  const clear = () => {
    strike('')
    second('')
    bowl('')
  }
  return (
    <form
      className="card inset stack"
      onSubmit={(e) => {
        e.preventDefault()
        send({ type: 'start', bat: bat.id, on, off, bowler, xiA: line[a.id], xiB: line[b.id] })
      }}
    >
      <h2>{s.i ? 'Start the chase · Target ' + (s.i.runs + 1) : 'Start match'}</h2>
      {!s.i && (
        <>
          <Choice
            label="Batting first"
            items={[a, b].map((x) => [x.id, x.name])}
            value={bat.id}
            change={(v) => {
              choose(v)
              clear()
            }}
          />
          {[a, b].map((tm) => (
            <details key={tm.id}>
              <summary>
                {tm.name} · Playing XI ({line[tm.id].length}/11)
              </summary>
              <div className="grid sm:grid-cols-2 gap-2 py-3">
                {tm.players.map((p) => {
                  const active = line[tm.id].includes(p.id)
                  return (
                    <label className="checkline" key={p.id}>
                      <input
                        type="checkbox"
                        checked={active}
                        disabled={[tm.captain, tm.keeper].includes(p.id)}
                        onChange={() => {
                          clear()
                          set({
                            ...line,
                            [tm.id]: active
                              ? line[tm.id].filter((id) => id !== p.id)
                              : [...line[tm.id], p.id],
                          })
                        }}
                      />
                      {p.name} {p.id === tm.captain ? '(C)' : ''} {p.id === tm.keeper ? '(WK)' : ''}
                    </label>
                  )
                })}
              </div>
            </details>
          ))}
        </>
      )}
      <Choice
        label={bat.name + ' · Striker'}
        required
        items={[['', 'Select opener'], ...options(bat, line[bat.id])]}
        value={on}
        change={(v) => {
          strike(v)
          if (v === off) second('')
        }}
      />
      <Choice
        label="Non-striker"
        required
        items={[
          ['', 'Select partner'],
          ...options(
            bat,
            line[bat.id].filter((id) => id !== on),
          ),
        ]}
        value={off}
        change={second}
      />
      <Choice
        label={field.name + ' · Opening bowler'}
        required
        items={[['', 'Select bowler'], ...options(field, line[field.id])]}
        value={bowler}
        change={bowl}
      />
      <button className="btn primary" disabled={Object.values(line).some((x) => x.length !== 11)}>
        Start innings
      </button>
    </form>
  )
}
const extras = [
  ['', 'Regular ball'],
  ['wd', 'Wide (+1)'],
  ['nb', 'No ball (+1)'],
  ['b', 'Bye'],
  ['lb', 'Leg bye'],
  ['nb+b', 'No ball + byes'],
  ['nb+lb', 'No ball + leg byes'],
]
function Delivery({ i, send, close, kind }) {
  const [e, set] = useState({
    ...dot(),
    extra: kind === 'Extras' ? 'wd' : '',
    out: kind === 'Wicket' ? possible(i, dot())[0] : '',
    victim: kind === 'Wicket' ? i.on : null,
  })
  const patch = (p) => set({ ...e, ...p })
  const batRuns = ['', 'nb'].includes(e.extra)
  const changeRuns = (x) => {
    const n = +x,
      d = {
        ...e,
        bat: batRuns ? n : 0,
        runs: batRuns ? 0 : n,
        boundary: batRuns && [4, 6].includes(n) && !e.out,
      }
    if (e.out && n) {
      d.out = 'Run Out'
      d.fielder = null
    }
    set(d)
  }
  const selectOut = (out) =>
    patch({
      out,
      fielder: null,
      victim: out ? i.on : null,
      crossed: false,
      next: null,
      boundary: !out && [4, 6].includes(e.bat),
    })
  const need = incoming(i, e)
  return (
    <Modal title={kind === 'More' ? 'Record delivery' : kind} close={close}>
      <form
        className="stack"
        onSubmit={async (ev) => {
          ev.preventDefault()
          if (await send({ ...e, next: need ? e.next : null })) close()
        }}
      >
        <Choice
          label="Delivery"
          items={extras}
          value={e.extra}
          change={(extra) => {
            const bye = ['b', 'lb', 'nb+b', 'nb+lb'].includes(extra)
            const d = { ...dot(), extra, runs: bye ? 1 : 0 }
            if (e.out) {
              d.out = possible(i, d)[0]
              d.victim = i.on
            }
            set(d)
          }}
        />
        <Choice
          label={batRuns ? 'Runs off the bat' : 'Additional runs'}
          value={batRuns ? e.bat : e.runs}
          change={changeRuns}
          items={[0, 1, 2, 3, 4, 5, 6].filter((n) => n || batRuns || e.extra === 'wd')}
        />
        {[4, 6].includes(e.bat) && !e.out && (
          <label className="checkline">
            <input type="checkbox" checked={e.boundary} onChange={() => patch({ boundary: !e.boundary })} />
            Boundary
          </label>
        )}
        <Choice
          label="Dismissal"
          items={[['', 'No wicket'], ...possible(i, e)]}
          value={e.out}
          change={selectOut}
        />
        {e.out === 'Run Out' && (
          <>
            <Choice
              label="Dismissed batter"
              items={options(i.bat, [i.on, i.off])}
              value={e.victim}
              change={(victim) => patch({ victim })}
            />
            <label className="checkline">
              <input type="checkbox" checked={e.crossed} onChange={() => patch({ crossed: !e.crossed })} />
              Crossed on the unfinished run
            </label>
          </>
        )}
        {fieldRequired(e.out) && (
          <Choice
            label="Fielder"
            required
            items={[['', 'Choose fielder'], ...options(i.field, i.fieldXI)]}
            value={e.fielder || ''}
            change={(fielder) => patch({ fielder })}
          />
        )}
        {need && (
          <Choice
            label="Incoming batter"
            required
            items={[
              ['', 'Choose batter'],
              ...options(
                i.bat,
                i.batXI.filter((id) => !get(i.batters, id)),
              ),
            ]}
            value={e.next || ''}
            change={(next) => patch({ next })}
          />
        )}
        <small>
          {legal(e) ? 'Legal ball' : 'Extra delivery'}
          {isNB(e) ? ' · Next ball is a free hit' : ''}
        </small>
        <button className={'btn ' + (e.out ? 'crimson' : 'primary')}>
          Save {total(e)} {total(e) === 1 ? 'run' : 'runs'}
          {e.out ? ' + wicket' : ''}
        </button>
      </form>
    </Modal>
  )
}
export function Scorer({ t, m, s, run }) {
  const [modal, show] = useState(''),
    [bowler, pick] = useState('')
  if (!m) return <p>Create a fixture to start scoring.</p>
  const send = (event) => run({ op: 'event', id: m.id, event })
  const { i, done } = s
  return (
    <div className="stack">
      {i && (
        <section className="card inset stack score-desk-hero">
          <div className="row">
            <h2>
              <Crest team={i.bat} size={36} /> {i.bat.code} · {i.runs}/{i.wickets}
            </h2>
            <b>
              {ov(i.legal)} / {m.overs} ov
            </b>
          </div>
          <div className="gold">{equation(s)}</div>
          {!i.closed && (
            <>
              <div className="row">
                <strong>{person(i.bat, i.on)} *</strong>
                <span>{person(i.bat, i.off)}</span>
              </div>
              <div className="row">
                <span>Bowling · {person(i.field, i.bowler)}</span>
                {i.free && <b className="gold">FREE HIT</b>}
              </div>
            </>
          )}
        </section>
      )}
      {i &&
        !i.closed &&
        (i.needBowler ? (
          <section className="card inset stack">
            <h3>End of over</h3>
            <Choice
              label="Next bowler"
              items={[
                ['', 'Choose bowler'],
                ...options(
                  i.field,
                  i.fieldXI.filter((x) => x !== i.bowler),
                ),
              ]}
              value={bowler}
              change={pick}
            />
            <button
              className="btn primary"
              disabled={!bowler}
              onClick={async () => {
                if (await send({ type: 'bowler', bowler })) pick('')
              }}
            >
              Start over {i.legal / 6 + 1}
            </button>
          </section>
        ) : (
          <div className="keypad" aria-label="Record delivery">
            {[0, 1, 2, 3, 4, 6].map((n) => (
              <button key={n} className={'key k' + n} onClick={() => send(dot(n))} aria-label={n + ' runs'}>
                <b>{n}</b>
                <small>
                  {n === 0 ? 'DOT' : n === 4 ? 'FOUR' : n === 6 ? 'SIX' : n === 1 ? 'RUN' : 'RUNS'}
                </small>
              </button>
            ))}
            {['Extras', 'Wicket', 'More'].map((k) => (
              <button
                key={k}
                className={'btn ' + (k === 'Wicket' ? 'crimson' : '')}
                onClick={() => show(k)}
              >
                {k}
              </button>
            ))}
          </div>
        ))}
      {i && (
        <div className="grid grid-cols-2 gap-3">
          <button
            className="btn"
            onClick={() => {
              if (m.events.at(-1).type === 'start' && !confirm('Undo the start of this innings?')) return
              run({ op: 'undo', id: m.id })
            }}
          >
            <Undo2 size={18} />
            Undo {m.events.at(-1).type}
          </button>
          {!i.closed && (
            <button className="btn" onClick={() => send({ type: 'swap' })}>
              <ArrowLeftRight size={18} />
              Swap strike
            </button>
          )}
        </div>
      )}
      {(!i || i.closed) && !done && <Open {...{ m, s, t, send }} />}
      {i && <ThisOver i={i} />}
      {i && !i.closed && <Figures i={i} />}
      {modal && <Delivery {...{ i, send }} kind={modal} close={() => show('')} />}
    </div>
  )
}
export function Broadcast({ m, run, alert }) {
  const [value, edit] = useState(m?.video.youtube || ''),
    [copied, copy] = useState(false)
  if (!m) return <p>Select a fixture first.</p>
  const url = link(m.id, 'overlay')
  const toggle = (on) => {
    const youtube = youtubeID(value)
    if (on && !youtube) {
      alert('Enter a YouTube Live URL or 11-character video ID.')
      return
    }
    run({ op: 'video', id: m.id, video: { on, youtube: on ? youtube : m.video.youtube } })
  }
  return (
    <div className="stack">
      <div className="card inset stack">
        <div className="row">
          <h2>Live video</h2>
          <button
            className={'btn ' + (m.video.on ? 'crimson' : '')}
            role="switch"
            aria-checked={m.video.on}
            onClick={() => toggle(!m.video.on)}
          >
            <Video size={18} />
            {m.video.on ? 'ON' : 'OFF'}
          </button>
        </div>
        <Field
          label="YouTube Live link or video ID"
          placeholder="Paste the public watch link"
          value={value}
          onChange={(e) => edit(e.target.value)}
        />
        <button className="btn primary" onClick={() => toggle(true)}>
          {m.video.on ? 'Update player' : 'Turn on live video'}
        </button>
        <small>Use an embeddable public or unlisted video. Never enter a stream key.</small>
      </div>
      <div className="card inset stack">
        <h2>OBS overlay</h2>
        <small>
          Copy this match’s link into a Browser Source in OBS. Set width to 1920 and height to 1080.
        </small>
        <Field
          label="OBS Browser Source · 1920 × 1080"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
        <div className="flex flex-wrap gap-3">
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url)
                copy(true)
              } catch {
                prompt('Copy browser source', url)
              }
            }}
          >
            <Copy size={16} />
            {copied ? 'Copied' : 'Copy URL'}
          </button>
          <a target="_blank" rel="noreferrer" className="btn" href={url}>
            <ExternalLink size={16} />
            Preview
          </a>
        </div>
        <small>
          {__PRACTICE__
            ? 'Practice mode only. Use the live scorer for the broadcast link.'
            : 'The transparent score bug appears after the innings starts. Video can be off.'}
        </small>
      </div>
    </div>
  )
}
