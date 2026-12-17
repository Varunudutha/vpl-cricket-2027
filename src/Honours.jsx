import React, { useState, useEffect } from 'react'
import { Trophy, Download, Share2, ImageDown } from 'lucide-react'
import { Crest, Modal } from './ui.jsx'
import { honours } from '../shared/results.js'
import { drawPoster } from './poster.js'

function Preview({ t, info, close }) {
  const [preview, set] = useState(null),
    [error, report] = useState('')
  useEffect(() => {
    let done = false,
      url
    drawPoster(t, info)
      .then((blob) => {
        if (done) return
        url = URL.createObjectURL(blob)
        const name =
          (t.title + '-' + info.winner.code + '-champions').replace(/[^\p{Letter}\p{Number}-]+/gu, '-') +
          '.png'
        const file = new File([blob], name, { type: 'image/png' })
        set({ url, name, file })
      })
      .catch(() => {
        if (!done) report('Could not draw the poster. Close this window and try again.')
      })
    return () => {
      done = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [])
  async function share() {
    try {
      await navigator.share({ title: t.title + ' champions', files: [preview.file] })
    } catch (e) {
      if (e.name !== 'AbortError')
        report('Sharing is unavailable here. Download the PNG and attach it instead.')
    }
  }
  return (
    <Modal title="Champions poster" close={close}>
      {preview ? (
        <>
          <img
            className="poster-preview"
            src={preview.url}
            alt={info.winner.name + ' · ' + t.title + ' champions'}
          />
          <div className="poster-actions">
            <a className="btn primary" download={preview.name} href={preview.url}>
              <Download size={18} /> Download PNG
            </a>
            {navigator.canShare?.({ files: [preview.file] }) && (
              <button className="btn" onClick={share}>
                <Share2 size={18} />
                Share
              </button>
            )}
          </div>
          <small>1080 × 1350 px · Awards include completed matches.</small>
        </>
      ) : (
        !error && <p>Preparing the poster…</p>
      )}
      {error && <p role="alert">{error}</p>}
    </Modal>
  )
}

export function Honours({ t, scores, run, current }) {
  const [revision, preview] = useState(null)
  const info = honours(t, scores)
  const { winner, candidate, league, fixture, runner } = info
  if (current && current !== fixture?.id) return null
  if (!winner && !(candidate && run)) return <p className="help">{info.hint}</p>
  return (
    <section className="champions">
      <div className="champion-name">
        <Crest team={winner || candidate} size={62} />
        <div>
          <small>{winner ? 'Champions' : 'League leader'}</small>
          <h2>{(winner || candidate).name}</h2>
          <p>
            {runner
              ? 'Runners-up · ' + runner.name
              : league
                ? info.result
                : 'Confirm only if there are no more games or playoffs.'}
          </p>
        </div>
      </div>
      {winner ? (
        <button className="btn" onClick={() => preview(t.revision)}>
          <ImageDown size={18} />
          Winners poster
        </button>
      ) : (
        <button
          className="btn"
          onClick={() => {
            if (confirm('Confirm ' + candidate.name + ' as champions and publish the winners poster?'))
              run({ op: 'league', closed: true })
          }}
        >
          <Trophy size={17} />
          Confirm champions
        </button>
      )}
      {league && run && (
        <button
          className="btn reopen"
          onClick={() => {
            if (confirm('Remove the league title and hide the poster? Scores will stay intact.'))
              run({ op: 'league', closed: false })
          }}
        >
          Reopen league
        </button>
      )}
      {winner && revision === t.revision && <Preview t={t} info={info} close={() => preview(null)} />}
    </section>
  )
}
