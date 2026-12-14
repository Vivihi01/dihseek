import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Member } from '../types'
import { Icon, type IconName } from './Icon'
import { Avatar } from './ui'

type MenuAction = {
  id: string
  label: string
  icon: IconName
  danger?: boolean
  onSelect: () => void
}

export function MessageContextMenu({
  x,
  y,
  author,
  pinned,
  canReply,
  canReact,
  canPin,
  canDelete,
  onReply,
  onReact,
  onPin,
  onCopyText,
  onCopyId,
  onOpenProfile,
  onDelete,
  onClose,
}: {
  x: number
  y: number
  author: Member
  pinned: boolean
  canReply: boolean
  canReact: boolean
  canPin: boolean
  canDelete: boolean
  onReply: () => void
  onReact: () => void
  onPin: () => void
  onCopyText: () => void
  onCopyId: () => void
  onOpenProfile: () => void
  onDelete: () => void
  onClose: () => void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const margin = 10
    const nextX = Math.max(margin, Math.min(x, window.innerWidth - rect.width - margin))
    const nextY = Math.max(margin, Math.min(y, window.innerHeight - rect.height - margin))
    setPos({ x: nextX, y: nextY })
  }, [x, y])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    const dismiss = () => onClose()
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('resize', dismiss)
    window.addEventListener('blur', dismiss)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('resize', dismiss)
      window.removeEventListener('blur', dismiss)
    }
  }, [onClose])

  const run = (action: () => void) => () => {
    onClose()
    action()
  }

  const actions: MenuAction[] = []
  if (canReply) {
    actions.push({ id: 'reply', label: 'Reply', icon: 'reply', onSelect: run(onReply) })
  }
  if (canReact) {
    actions.push({ id: 'react', label: 'Add Reaction', icon: 'smile', onSelect: run(onReact) })
  }
  if (canPin) {
    actions.push({
      id: 'pin',
      label: pinned ? 'Unpin Message' : 'Pin Message',
      icon: 'pin',
      onSelect: run(onPin),
    })
  }
  actions.push(
    { id: 'copy', label: 'Copy Text', icon: 'copy', onSelect: run(onCopyText) },
    { id: 'copy-id', label: 'Copy Message ID', icon: 'tag', onSelect: run(onCopyId) },
    { id: 'profile', label: 'View Profile', icon: 'users', onSelect: run(onOpenProfile) },
  )
  if (canDelete) {
    actions.push({
      id: 'delete',
      label: 'Delete Message',
      icon: 'trash',
      danger: true,
      onSelect: run(onDelete),
    })
  }

  return createPortal(
    <div
      ref={ref}
      className="message-context-menu"
      role="menu"
      aria-label={`Message from ${author.name}`}
      style={{ left: pos.x, top: pos.y }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="message-context-head">
        <Avatar
          name={author.name}
          hue={author.hue}
          src={author.avatar}
          size={26}
          isSelf={author.isSelf}
        />
        <span className="message-context-identity">
          <strong>{author.name}</strong>
          <span>@{author.username}</span>
        </span>
      </div>
      <div className="message-context-list">
        {actions.map((action) => (
          <button
            key={action.id}
            type="button"
            role="menuitem"
            className={`message-context-item ${
              action.danger ? 'is-danger' : ''
            } ${action.id === 'copy' || action.id === 'delete' ? 'has-rule' : ''}`}
            onClick={action.onSelect}
          >
            <Icon name={action.icon} size={16} />
            <span>{action.label}</span>
          </button>
        ))}
      </div>
    </div>,
    document.body,
  )
}
