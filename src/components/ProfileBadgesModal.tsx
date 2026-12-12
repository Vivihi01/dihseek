import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { BadgeMark } from './BadgeMark'
import { Icon } from './Icon'

export type BadgeWindowItem = {
  id: string
  label: string
  description: string
  color: string
  glyph?: string
  logo?: string
  image?: string
  custom?: boolean
}

export function ProfileBadgesModal({
  badges,
  username,
  initialBadgeId,
  onClose,
}: {
  badges: BadgeWindowItem[]
  username: string
  initialBadgeId?: string
  onClose: () => void
}) {
  const [selectedId, setSelectedId] = useState(
    () => initialBadgeId ?? badges[0]?.id ?? '',
  )
  const selected = useMemo(
    () => badges.find((badge) => badge.id === selectedId) ?? badges[0],
    [badges, selectedId],
  )
  const listRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const list = listRef.current
    const active = list?.querySelector<HTMLElement>('.badge-window-item[aria-selected="true"]')
    if (!list || !active) return
    const listRect = list.getBoundingClientRect()
    const itemRect = active.getBoundingClientRect()
    if (itemRect.top < listRect.top) {
      list.scrollTop += itemRect.top - listRect.top - 8
    } else if (itemRect.bottom > listRect.bottom) {
      list.scrollTop += itemRect.bottom - listRect.bottom + 8
    }
  }, [selected?.id])

  useEffect(() => {
    if (!selected && badges[0]) setSelectedId(badges[0].id)
  }, [badges, selected])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  if (!selected) return null

  return createPortal(
    <div
      className="badge-window-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        className="badge-window"
        style={{ '--badge-accent': selected.color } as CSSProperties}
        role="dialog"
        aria-modal="true"
        aria-label="Profile badges"
      >
        <header className="badge-window-head">
          <div>
            <h2>Profile badges</h2>
            <span>DihSeek · @{username}</span>
          </div>
          <button
            type="button"
            className="badge-window-close"
            onClick={onClose}
            aria-label="Close profile badges"
          >
            <Icon name="close" size={18} />
          </button>
        </header>

        <div className="badge-window-body">
          <div className="badge-window-list" role="listbox" aria-label="Badges" ref={listRef}>
            {badges.map((badge) => (
              <button
                key={badge.id}
                type="button"
                role="option"
                aria-selected={badge.id === selected.id}
                className={`badge-window-item ${badge.id === selected.id ? 'is-active' : ''}`}
                title={badge.description}
                style={{ '--badge-color': badge.color } as CSSProperties}
                onClick={() => setSelectedId(badge.id)}
              >
                <BadgeMark badge={badge} size="sm" />
                <span className="badge-window-item-copy">
                  <strong>{badge.label}</strong>
                </span>
                {badge.custom && <span className="badge-window-custom">CUSTOM</span>}
              </button>
            ))}
          </div>

          <div className="badge-window-detail">
            <span className="badge-window-stars" aria-hidden="true" />
            <div className="badge-window-stage">
              <span className="badge-window-glow" aria-hidden="true" />
              <BadgeMark badge={selected} size="lg" className="badge-window-mark" />
            </div>
            <div className="badge-window-detail-copy">
              <h3>{selected.label}</h3>
              <p>{selected.description}</p>
            </div>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  )
}
