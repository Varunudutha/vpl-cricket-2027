import React, { useState } from 'react'
import { Check, Link2, Plus, Trophy, ChevronDown } from 'lucide-react'
import { Field, Modal } from './ui.jsx'
import { activeCup, withCup, tournamentLink } from './links.js'

export function TournamentPicker({ t, cups, desk, admin, run, pending, connected, alert }) {
  const [open, show] = useState(false),
    [name, type] = useState(''),
    [copied, copy] = useState(false)
  const manage = desk && admin
  if (!manage && cups.length < 2) return null
  const choices = cups.some((x) => x.id === activeCup) ? cups : [{ id: activeCup, title: t.title }, ...cups]
  function switchCup(id) {
    const path = desk ? (__PRACTICE__ ? '/?desk=1' : '/admin') : '/'
    if (!pending && id !== activeCup) location.assign(withCup(path, id))
  }
  async function share() {
    const url = tournamentLink(location.origin)
    try {
      await navigator.clipboard.writeText(url)
      copy(true)
      setTimeout(() => copy(false), 2500)
    } catch {
      window.prompt('Copy tournament link', url)
    }
  }
  function close() {
    show(false)
    alert('')
    type('')
  }
  return (
    <div className="cup-tools">
      <label className="cup-select">
        <Trophy size={18} />
        <select
          aria-label="Switch tournament"
          disabled={pending}
          value={activeCup}
          onChange={(e) => switchCup(e.target.value)}
        >
          {choices.map((x) => (
            <option value={x.id} key={x.id}>
              {x.title}
            </option>
          ))}
        </select>
        <ChevronDown size={15} />
      </label>
      {!__PRACTICE__ && (
        <button
          type="button"
          className="btn cup-link"
          onClick={share}
          title="Copy tournament link"
          aria-label={copied ? 'Link copied' : 'Copy tournament link'}
        >
          {copied ? <Check size={17} /> : <Link2 size={17} />}
          <span>{copied ? 'Copied' : 'Copy link'}</span>
        </button>
      )}
      {manage && (
        <button
          type="button"
          className="btn cup-create"
          disabled={pending || !connected}
          onClick={() => {
            alert('')
            show(true)
          }}
        >
          <Plus size={16} />
          <span>New tournament</span>
        </button>
      )}
      {open && manage && (
        <Modal title="New tournament" close={close}>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault()
              if (name.trim()) run({ op: 'newTournament', title: name.trim() })
            }}
          >
            <Field
              autoFocus
              required
              label="Tournament name"
              value={name}
              maxLength={50}
              onChange={(e) => type(e.target.value)}
              placeholder="e.g. Summer Cup 2027"
            />
            <p>
              Start with an empty team list and schedule. You can switch back to <strong>{t.title}</strong>{' '}
              at any time.
            </p>
            {!__PRACTICE__ && (
              <p className="help">Anyone can view this tournament in the public tournament list.</p>
            )}
            <button className="btn primary" disabled={!name.trim() || pending || !connected}>
              <Plus size={18} />
              Create tournament
            </button>
          </form>
        </Modal>
      )}
    </div>
  )
}
