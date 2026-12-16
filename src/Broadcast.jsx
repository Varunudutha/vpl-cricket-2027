import React from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { person } from '../shared/engine.js'
import { Crest } from './ui.jsx'

const events = {
  'HAT-TRICK': ['HAT-TRICK', '3', 'Three in a row'],
  CENTURY: ['CENTURY', '100', 'One hundred runs'],
  'HALF-CENTURY': ['FIFTY', '50', 'Half-century'],
  WICKET: ['WICKET', 'W', 'Breakthrough'],
  SIX: ['SIX', '6', 'Maximum'],
  FOUR: ['FOUR', '4', 'Boundary'],
}
function Stumps() {
  return (
    <div className="stumps">
      <i />
      <i />
      <i />
      <b />
      <b />
    </div>
  )
}
function Flight({ wicket }) {
  return (
    <div className="flight" aria-hidden="true">
      {wicket && <Stumps />}
      <div className="flight-path">
        <div className="flight-height">
          <div className="seam-ball" />
        </div>
      </div>
    </div>
  )
}
function Stinger({ flash, main }) {
  const { bat, field, ball, bursts } = flash
  const [title, number, caption] = events[main]
  const wicket = main === 'WICKET' || main === 'HAT-TRICK'
  const team = wicket ? field : bat
  const player =
    ball &&
    (main === 'HAT-TRICK' ? person(field, ball.bowler) : person(bat, wicket ? ball.victim : ball.striker))
  const extras = bursts.filter((item) => item !== main)
  return (
    <>
      <div className="strike-field" aria-hidden="true" />
      <div className="speed-lines" aria-hidden="true" />
      <div className="blades" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} style={{ '--n': n }} />
        ))}
      </div>
      <div className="blades opposite" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((n) => (
          <i key={n} style={{ '--n': n }} />
        ))}
      </div>
      <div className="flare" aria-hidden="true" />
      <div className="fragments" aria-hidden="true">
        {Array.from({ length: 40 }, (_, j) => (
          <i
            key={j}
            style={{
              '--angle': j * 137.5 + 'deg',
              '--delay': 0.4 + (j % 7) * 0.045 + 's',
              '--travel': 17 + ((j * 7) % 36) + 'vmax',
            }}
          />
        ))}
      </div>
      <div className="strike-wide" aria-hidden="true">
        {number}
      </div>
      <div className="fx-lockup">
        <div className="fx-credit">
          VPL <em>27</em>
          <span />
          {ball.mark} OV
        </div>
        <div className="strike-title">
          {team && <Crest team={team} size="var(--logo-size)" />}
          <strong data-title={title}>{title}</strong>
        </div>
        <div className="strike-caption">
          {player && <span>{player}</span>}
          <b>{[...extras, (main === 'WICKET' && ball?.out) || caption].join(' · ')}</b>
        </div>
      </div>
      <Flight wicket={wicket} />
      <div className="shine" aria-hidden="true" />
    </>
  )
}
export function FX({ flash, id }) {
  const main = flash?.id === id && Object.keys(events).find((key) => flash.bursts.includes(key))
  const reduced = useReducedMotion()
  return (
    <AnimatePresence>
      {main && (
        <motion.div
          key={flash.key}
          role="status"
          className={'stinger ' + main.toLowerCase()}
          initial={reduced ? false : { opacity: 0, clipPath: 'polygon(0 46%,100% 50%,100% 54%,0 50%)' }}
          animate={{ opacity: 1, clipPath: 'polygon(0 0,100% 0,100% 100%,0 100%)' }}
          exit={
            reduced ? { opacity: 0 } : { opacity: 0, clipPath: 'polygon(0 49%,100% 47%,100% 47%,0 49%)' }
          }
          transition={{ duration: reduced ? 0 : 0.22, ease: [0.25, 0.8, 0.22, 1] }}
        >
          <Stinger {...{ flash, main }} />
        </motion.div>
      )}
    </AnimatePresence>
  )
}
