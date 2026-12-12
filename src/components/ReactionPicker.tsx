import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { EMOJI_SHORTCODES } from '../emoji'
import { useMediaSrc } from '../mediaStore'
import type { Reaction, ServerEmoji } from '../types'
import { Icon } from './Icon'

export type ReactionPick = {
  emoji: string
  custom?: { name: string; src: string }
}

type EmojiGroup = {
  id: string
  label: string
  emoji: string[]
}

const QUICK_EMOJI = ['👍', '❤️', '😂', '🔥', '🎉', '👀', '💜', '✅']

const EMOJI_GROUPS: EmojiGroup[] = [
  {
    id: 'smileys',
    label: 'Smileys',
    emoji: [
      '😀', '😄', '😂', '🥹', '😍', '😎', '🤔', '😴',
      '🥳', '😭', '😤', '😅', '🫠', '🙃', '🤯', '😇',
    ],
  },
  {
    id: 'reactions',
    label: 'Reactions',
    emoji: [
      '👍', '👎', '👏', '🙌', '🤝', '💜', '❤️', '🔥',
      '✨', '🎉', '💯', '👀', '🫶', '🤌', '💬', '🎧',
    ],
  },
  {
    id: 'gaming',
    label: 'Gaming & chill',
    emoji: [
      '🎮', '🏆', '🕹️', '🎯', '⚡', '☕', '🍕', '🌙',
      '🚀', '🛠️', '📌', '🎬', '🎵', '🧊', '🌊', '⭐',
    ],
  },
]

const CURATED = new Set(EMOJI_GROUPS.flatMap((group) => group.emoji))

const ALL_EMOJI: { emoji: string; name: string }[] = (() => {
  const seen = new Set<string>()
  const rows: { emoji: string; name: string }[] = []
  for (const [name, emoji] of Object.entries(EMOJI_SHORTCODES)) {
    if (seen.has(emoji)) continue
    seen.add(emoji)
    rows.push({ emoji, name })
  }
  return rows
})()

const MORE_EMOJI = ALL_EMOJI.filter((entry) => !CURATED.has(entry.emoji))

const REACTION_RECENT_KEY = 'dihseek.emoji.reaction-recent.v1'

function isReactionPick(value: unknown): value is ReactionPick {
  if (!value || typeof value !== 'object') return false
  const entry = value as ReactionPick
  if (typeof entry.emoji !== 'string') return false
  if (!entry.custom) return true
  return typeof entry.custom.name === 'string' && typeof entry.custom.src === 'string'
}

function readRecentReactions(): ReactionPick[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(REACTION_RECENT_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isReactionPick).slice(0, 8) : []
  } catch {
    return []
  }
}

function writeRecentReactions(entries: ReactionPick[]) {
  try {
    localStorage.setItem(REACTION_RECENT_KEY, JSON.stringify(entries))
  } catch {
    /* storage unavailable */
  }
}

export function ReactionFace({ reaction }: { reaction: Reaction }) {
  const src = useMediaSrc(reaction.custom?.src)
  if (reaction.custom) {
    return src ? (
      <img
        className="reaction-emoji-img"
        src={src}
        alt={`:${reaction.custom.name}:`}
        title={`:${reaction.custom.name}:`}
        draggable={false}
      />
    ) : (
      <span className="reaction-emoji-fallback">:{reaction.custom.name}:</span>
    )
  }
  return <span>{reaction.emoji}</span>
}

function CustomEmojiImage({
  src,
  name,
  className = '',
}: {
  src: string
  name: string
  className?: string
}) {
  const resolved = useMediaSrc(src)
  if (!resolved) {
    return <span className={`picker-emoji-fallback ${className}`}>:{name}:</span>
  }
  return (
    <img
      className={`reaction-emoji-img ${className}`}
      src={resolved}
      alt={`:${name}:`}
      title={`:${name}:`}
      draggable={false}
    />
  )
}

export function ReactionPicker({
  anchorRect,
  serverEmojis,
  onPick,
  onClose,
}: {
  anchorRect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>
  serverEmojis: ServerEmoji[]
  onPick: (pick: ReactionPick) => void
  onClose: () => void
}) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null)
  const [query, setQuery] = useState('')
  const [recent, setRecent] = useState<ReactionPick[]>(readRecentReactions)

  useLayoutEffect(() => {
    const panel = panelRef.current
    if (!panel) return
    const rect = panel.getBoundingClientRect()
    let left = anchorRect.right - rect.width
    left = Math.max(8, Math.min(left, window.innerWidth - rect.width - 8))
    let top = anchorRect.top - rect.height - 8
    if (top < 8) top = Math.min(anchorRect.bottom + 8, window.innerHeight - rect.height - 8)
    setPosition({ left, top })
  }, [anchorRect])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const panel = panelRef.current
      if (panel && !panel.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, true)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  useEffect(() => {
    const onScroll = (event: Event) => {
      const panel = panelRef.current
      if (panel && event.target instanceof Node && panel.contains(event.target)) return
      onClose()
    }
    window.addEventListener('scroll', onScroll, true)
    return () => window.removeEventListener('scroll', onScroll, true)
  }, [onClose])

  const normalizedQuery = query.trim().toLowerCase().replace(/^:/, '').replace(/:$/, '')

  const searchResults = useMemo(() => {
    if (!normalizedQuery) return []
    const matchedEmoji = ALL_EMOJI.filter(
      (entry) =>
        entry.name.includes(normalizedQuery) ||
        entry.emoji === query.trim() ||
        entry.emoji === `:${normalizedQuery}:`,
    )
    return matchedEmoji.slice(0, 96)
  }, [normalizedQuery, query])

  const filteredCustom = useMemo(() => {
    if (!normalizedQuery) return serverEmojis
    return serverEmojis.filter((emoji) => emoji.name.toLowerCase().includes(normalizedQuery))
  }, [normalizedQuery, serverEmojis])

  const choose = (pick: ReactionPick) => {
    const next = [pick, ...recent.filter((entry) => entry.emoji !== pick.emoji)].slice(0, 8)
    setRecent(next)
    writeRecentReactions(next)
    onPick(pick)
    onClose()
  }

  const standardChoice = (emoji: string) => (
    <button
      type="button"
      key={emoji}
      className="reaction-picker-choice"
      title={emoji}
      aria-label={`React with ${emoji}`}
      onClick={() => choose({ emoji })}
    >
      {emoji}
    </button>
  )

  const customChoice = (emoji: ServerEmoji) => (
    <button
      type="button"
      key={emoji.id}
      className="reaction-picker-choice is-custom"
      title={`:${emoji.name}:`}
      aria-label={`React with :${emoji.name}:`}
      onClick={() =>
        choose({
          emoji: `:${emoji.name}:`,
          custom: { name: emoji.name, src: emoji.src },
        })
      }
    >
      <CustomEmojiImage src={emoji.src} name={emoji.name} />
    </button>
  )

  const renderGroup = (label: string, emoji: string[], custom?: ServerEmoji[]) => (
    <div className="reaction-picker-section" key={label}>
      <span className="reaction-picker-label">{label}</span>
      <div className="reaction-picker-grid">
        {emoji.map((entry) => standardChoice(entry))}
        {custom?.map((entry) => customChoice(entry))}
      </div>
    </div>
  )

  return (
    <div
      ref={panelRef}
      className="reaction-picker"
      role="dialog"
      aria-label="Add reaction"
      style={
        position
          ? { left: position.left, top: position.top, visibility: 'visible' }
          : { visibility: 'hidden' }
      }
    >
      <div className="reaction-picker-head">
        <div>
          <strong>Add reaction</strong>
          <span>Emoji and server emojis</span>
        </div>
        <button
          type="button"
          className="reaction-picker-close"
          onClick={onClose}
          aria-label="Close reaction picker"
          title="Close"
        >
          <Icon name="close" size={14} />
        </button>
      </div>

      <label className="reaction-picker-search">
        <Icon name="search" size={14} />
        <input
          autoFocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search emoji or :name:"
          aria-label="Search reaction emoji"
        />
      </label>

      <div className="reaction-picker-scroll">
        {normalizedQuery ? (
          <>
            {filteredCustom.length > 0 &&
              renderGroup(
                'Server emojis',
                [],
                filteredCustom,
              )}
            {searchResults.length > 0 &&
              renderGroup(
                'Matching emoji',
                searchResults.map((entry) => entry.emoji),
              )}
            {filteredCustom.length === 0 && searchResults.length === 0 && (
              <div className="reaction-picker-empty">No emoji matches “{query.trim()}”</div>
            )}
          </>
        ) : (
          <>
            {recent.length > 0 &&
              renderGroup(
                'Recently used',
                recent.filter((entry) => !entry.custom).map((entry) => entry.emoji),
                recent
                  .filter((entry) => entry.custom)
                  .map((entry) => ({
                    id: `recent-${entry.custom!.name}`,
                    name: entry.custom!.name,
                    src: entry.custom!.src,
                    addedAt: '',
                  })),
              )}
            {serverEmojis.length > 0 && (
              <div className="reaction-picker-section">
                <span className="reaction-picker-label">
                  Server emojis <em>{serverEmojis.length}</em>
                </span>
                <div className="reaction-picker-grid">
                  {serverEmojis.map((emoji) => customChoice(emoji))}
                </div>
              </div>
            )}
            <div className="reaction-picker-section">
              <span className="reaction-picker-label">Quick picks</span>
              <div className="reaction-picker-grid">
                {QUICK_EMOJI.map((emoji) => standardChoice(emoji))}
              </div>
            </div>
            {EMOJI_GROUPS.map((group) =>
              renderGroup(group.label, group.emoji),
            )}
            {MORE_EMOJI.length > 0 &&
              renderGroup(
                'All emoji',
                MORE_EMOJI.map((entry) => entry.emoji),
              )}
          </>
        )}
      </div>
    </div>
  )
}
