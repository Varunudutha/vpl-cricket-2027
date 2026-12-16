import React, { useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, Radio } from 'lucide-react'
import { get, person, rate, ov, legal } from '../shared/engine.js'
export const ErrorContext = React.createContext('')
export const date = (x) =>
  new Date(x + '+05:30').toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
export const link = (id, kind = 'match') =>
  location.origin + (__PRACTICE__ ? '/?' + kind + '=' : '/' + kind + '/') + id
export function Mark() {
  return (
    <div className="logo" aria-label="VPL 2027">
      <svg width="51" height="46" viewBox="0 0 58 46" fill="none">
        <path fill="#17d4ef" d="M0 40Q18 18 42 14Q19 23 0 40M4 46Q24 19 53 17Q30 22 4 46" />
        <path fill="#fcb72c" d="M0 32Q12 8 37 3Q13 13 0 32" />
        <circle cx="43" cy="13" r="12" fill="#ffb926" />
        <path d="M32 10Q46 9 53 20M34 6Q48 6 54 16" stroke="#071326" strokeWidth="2" />
      </svg>
      <span>
        VPL<em>27</em>
      </span>
    </div>
  )
}
export function Crest({ team, size = 36 }) {
  const style = { width: size, height: size, '--team': team.color }
  if (team.logo?.startsWith('data:'))
    return <img className="crest object-contain" src={team.logo} alt="" style={style} />
  return (
    <span aria-hidden className={'crest ' + (team.logo || 'mono')} style={style}>
      {!team.logo && team.code}
    </span>
  )
}
export function Status({ status }) {
  return (
    <span className={'status ' + (status === 'Live' ? 'hot' : '')}>
      {status === 'Live' && <b />}
      {status}
    </span>
  )
}
export function Tabs({ items, value, onChange, kind = '' }) {
  return (
    <div className={'tabs ' + kind}>
      {items.map((x) => {
        const [label, Icon] = Array.isArray(x) ? x : [x]
        return (
          <button
            type="button"
            key={label}
            className={value === label ? 'active' : ''}
            aria-pressed={value === label}
            onClick={() => onChange(label)}
          >
            {Icon && <Icon size={18} />}
            {label}
          </button>
        )
      })}
    </div>
  )
}
export function Modal({ children, title, close }) {
  const ref = useRef(),
    error = React.useContext(ErrorContext)
  useEffect(() => {
    const node = ref.current
    node.showModal()
    return () => node.close()
  }, [])
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <div className="sheet stack">
        <div className="flex items-center justify-between">
          <h2>{title}</h2>
          <button aria-label="Close" type="button" onClick={close}>
            <X />
          </button>
        </div>
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
        {children}
      </div>
    </dialog>
  )
}
export function Field({ label, children, ...props }) {
  return (
    <label>
      {label}
      {children || <input {...props} />}
    </label>
  )
}
export function Choice({ label, items, value, change, ...props }) {
  return (
    <Field label={label}>
      <select {...props} value={value} onChange={(e) => change(e.target.value)}>
        {items.map((x) => {
          const [key, text] = Array.isArray(x) ? x : [x, x]
          return (
            <option key={key} value={key}>
              {text}
            </option>
          )
        })}
      </select>
    </Field>
  )
}
export function Ball({ h }) {
  return (
    <motion.span
      initial={{ scale: 0.7, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      title={h.out || h.label}
      className={
        'pill ' + (h.out ? 'red' : h.boundary ? (h.bat === 4 ? 'four' : 'six') : h.extra ? 'extra' : '')
      }
    >
      {h.label}
    </motion.span>
  )
}
export function ThisOver({ i }) {
  const o = i.overs.at(-1),
    n = o?.balls.filter(legal).length || 0
  return (
    <section className="card over">
      <div className="row">
        <h3>
          <Radio size={19} /> {n === 6 ? 'Last over' : 'This over'}
        </h3>
        <span className="muted">
          Over {i.overs.length || 1} <b className="sep">·</b> <strong>{o?.runs || 0} runs</strong>
        </span>
      </div>
      <div className="pills">
        {o?.balls.map((h, k) => (
          <Ball key={i.overs.length + '-' + k + '-' + h.label} h={h} />
        ))}
        {!i.closed && Array.from({ length: 6 - n }, (_, j) => <span key={j} className="pill ghost" />)}
      </div>
    </section>
  )
}
export function BatIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="2">
      <path d="m2 16 11-11 6 6L8 22zM16 8l6-6M14 20h.1" />
      <circle cx="19" cy="19" r="2.6" />
    </svg>
  )
}
export function BallIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.8">
      <circle cx="12" cy="12" r="9.5" />
      <path d="M3 12Q14 15 14 3M21 12Q10 9 10 21" />
    </svg>
  )
}
export function Figures({ i, full = false }) {
  const bat = full ? i.batters : [i.on, i.off].map((id) => get(i.batters, id)).filter(Boolean),
    bowl = full ? i.bowlers : [get(i.bowlers, i.bowler)]
  const ex = i.extras
  return (
    <section className="card figures">
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <h3>
                  <BatIcon />
                  {full ? 'Batting' : 'Batters'}
                </h3>
              </th>
              {['R', 'B', '4s', '6s', 'SR'].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bat.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>
                    {person(i.bat, p.id)}
                    {!i.closed && i.on === p.id && <span className="gold"> *</span>}
                  </strong>
                  {full && <small>{p.dismissal || 'not out'}</small>}
                </td>
                <td>
                  <strong>{p.runs}</strong>
                </td>
                <td>{p.balls}</td>
                <td>{p.fours}</td>
                <td>{p.sixes}</td>
                <td>{rate(p.runs, p.balls, 100)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {full && (
        <div className="inset text-sm stack">
          <div className="row">
            <b>Extras · {Object.values(ex).reduce((a, b) => a + b, 0)}</b>
            <span>
              WD {ex.wd} · NB {ex.nb} · B {ex.b} · LB {ex.lb}
            </span>
          </div>
          <div className="row gold">
            <b>Total</b>
            <b>
              {i.runs}/{i.wickets} ({ov(i.legal)} ov)
            </b>
          </div>
          <div>
            Yet to bat ·{' '}
            {i.batXI
              .filter((id) => !get(i.batters, id))
              .map((id) => person(i.bat, id))
              .join(', ') || 'None'}
          </div>
          <b>Fall of wickets</b>
          <div className="flex flex-wrap gap-2">
            {i.fow.map((x, j) => (
              <span className="tag" key={j}>
                {x.score}-{j + 1} · {person(i.bat, x.victim)} ({x.at})
              </span>
            ))}
            {!i.fow.length && 'No wickets'}
          </div>
        </div>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <h3>
                  <BallIcon />
                  {full ? 'Bowling' : 'Bowler'}
                </h3>
              </th>
              {['O', 'M', 'R', 'W', 'Econ'].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {bowl.map((p) => (
              <tr key={p.id}>
                <td>
                  <strong>{person(i.field, p.id)}</strong>
                </td>
                <td>{ov(p.legal)}</td>
                <td>{p.maidens}</td>
                <td>{p.conceded}</td>
                <td>
                  <strong>{p.wickets}</strong>
                </td>
                <td>{rate(p.conceded, p.legal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
export function FX({ flash, id }) {
  return (
    <AnimatePresence>
      {flash?.id === id && (
        <motion.div
          className={'fx ' + (flash.bursts.includes('WICKET') ? 'wkt' : '')}
          key={flash.key}
          initial={{ opacity: 0, x: '-25%' }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: '20%' }}
          transition={{ duration: 0.25 }}
        >
          {flash.bursts.join(' • ')}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
