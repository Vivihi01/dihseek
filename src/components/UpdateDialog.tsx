import { useEffect, useRef, useState } from 'react'
import { Icon } from './Icon'
import { LogoMark } from './Logo'
import { DISCORD_INVITE_URL, RELEASES_URL, type UpdateRelease } from '../updates'

export function UpdateDialog({
  release,
  newer,
  onSnooze,
  onDismiss,
}: {
  release: UpdateRelease
  newer: boolean
  onSnooze: () => void
  onDismiss: () => void
}) {
  const [closing, setClosing] = useState(false)
  const closingRef = useRef(false)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const downloadUrl = release.downloadUrl || RELEASES_URL

  const finish = (action: () => void) => {
    if (closingRef.current) return
    closingRef.current = true
    setClosing(true)
    window.setTimeout(action, 160)
  }

  useEffect(() => {
    dialogRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') finish(onSnooze)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
    // The dialog is short-lived; the first callbacks are the ones we want.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div
      className={`modal-overlay update-overlay ${closing ? 'is-closing' : ''}`}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) finish(onSnooze)
      }}
    >
      <div
        className="update-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-dialog-title"
        ref={dialogRef}
        tabIndex={-1}
      >
        <button
          type="button"
          className="update-dialog-close"
          onClick={() => finish(onDismiss)}
          aria-label="Dismiss this version"
          title="Don't show this version again"
        >
          <Icon name="close" size={14} />
        </button>

        <header className="update-dialog-head">
          <LogoMark size={46} className="update-dialog-logo" />
          <div className="update-dialog-heading">
            <h2 id="update-dialog-title">
              {newer ? 'New version available' : "What's new in DihSeek"}
            </h2>
            <span className="update-dialog-version">V{release.version}</span>
          </div>
        </header>

        <div className="update-dialog-chips">
          <span className="update-dialog-chip is-new">New</span>
          {DISCORD_INVITE_URL ? (
            <a
              className="update-dialog-chip is-community"
              href={DISCORD_INVITE_URL}
              target="_blank"
              rel="noreferrer"
            >
              Join the Discord
            </a>
          ) : (
            <span
              className="update-dialog-chip is-community is-muted"
              title="Community invite coming soon"
            >
              Join the Discord
            </span>
          )}
        </div>

        <section className="update-dialog-notes" aria-labelledby="update-dialog-notes-title">
          <h3 id="update-dialog-notes-title">What's new about DihSeek</h3>
          {(release.title || release.date) && (
            <p className="update-dialog-meta">
              {release.title}
              {release.title && release.date ? ' · ' : ''}
              {release.date}
            </p>
          )}
          {release.notes.length > 0 ? (
            <ul className="update-dialog-notes-list">
              {release.notes.map((note, index) => (
                <li key={`${release.version}-${index}`}>{note}</li>
              ))}
            </ul>
          ) : (
            <p className="update-dialog-empty">Open the release page for the full notes.</p>
          )}
        </section>

        <footer className="update-dialog-actions">
          {newer ? (
            <a
              className="update-dialog-primary"
              href={downloadUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => finish(onDismiss)}
            >
              Install
            </a>
          ) : (
            <button
              type="button"
              className="update-dialog-primary"
              onClick={() => finish(onDismiss)}
            >
              Got it
            </button>
          )}
          <button
            type="button"
            className="update-dialog-secondary"
            onClick={() => finish(onSnooze)}
          >
            Remind me later
          </button>
        </footer>
      </div>
    </div>
  )
}
