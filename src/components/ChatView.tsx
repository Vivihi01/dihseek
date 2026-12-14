import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type {
  Channel,
  ChatMessage,
  ChatSettings,
  LanguageId,
  Member,
  ServerEmoji,
  ServerGif,
  ServerRole,
  ServerSound,
  VoiceParticipant,
} from '../types'
import { isVideoSrc, prepareMedia } from '../media'
import { putMedia, useMediaSrc } from '../mediaStore'
import { closeDelay, useAnimatedFlag } from '../motion'
import { canMentionRole, isServerManager, roleMentionToken } from '../servers'
import { mentionsRole, mentionsUsername } from '../notifications'
import {
  EMOJI_SHORTCODES,
  convertEmojiShortcodes,
  findEmojiShortcodes,
  type EmojiSuggestion,
} from '../emoji'
import { Icon, type IconName } from './Icon'
import { MessageContextMenu } from './MessageContextMenu'
import { ReactionFace, ReactionPicker, type ReactionPick } from './ReactionPicker'
import { Avatar, IconButton, MemberName } from './ui'
import fireGif from '../assets/gifs/fire.gif'
import waveGif from '../assets/gifs/wave.gif'
import starsGif from '../assets/gifs/stars.gif'
import mintGif from '../assets/gifs/mint.gif'

const IMAGE_URL = /(https?:\/\/[^\s]+?\.(?:png|jpe?g|gif|webp|avif)(?:\?[^\s]*)?)(?=\s|$)/gi
const IMAGE_TEST = /^https?:\/\/[^\s]+?\.(?:png|jpe?g|gif|webp|avif)(?:\?[^\s]*)?$/i
const LOCAL_MEDIA_TEST = /^idb:(image|video|audio):/

const EMOJI_GROUPS = [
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

const EMOJI_RECENT_KEY = 'dihseek.emoji.recent.v1'

function readRecentEmoji(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(EMOJI_RECENT_KEY) ?? '[]')
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === 'string').slice(0, 8)
      : []
  } catch {
    return []
  }
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${minutes}:${String(rest).padStart(2, '0')}`
}

const GIF_PRESETS = [
  { id: 'fire', label: 'Fire', src: fireGif },
  { id: 'wave', label: 'Wave', src: waveGif },
  { id: 'stars', label: 'Stars', src: starsGif },
  { id: 'mint', label: 'Mint', src: mintGif },
]

const GIF_MAP: Record<string, string> = {
  fire: fireGif,
  wave: waveGif,
  stars: starsGif,
  mint: mintGif,
}

type ComposerCommand = {
  name: string
  title: string
  hint: string
  icon: IconName
}

const COMPOSER_COMMANDS: ComposerCommand[] = [
  { name: 'soundboard', title: '/soundboard', hint: 'Open the soundboard and play a clip', icon: 'volume' },
  { name: 'gif', title: '/gif', hint: 'Open the GIF picker', icon: 'image' },
  { name: 'emoji', title: '/emoji', hint: 'Open the emoji picker', icon: 'smile' },
  { name: 'join', title: '/join', hint: 'Join the voice room you are viewing', icon: 'mic' },
  { name: 'leave', title: '/leave', hint: 'Disconnect from voice chat', icon: 'logout' },
  { name: 'mute', title: '/mute', hint: 'Toggle your voice microphone', icon: 'micOff' },
  { name: 'shrug', title: '/shrug', hint: 'Send text with ¯\\_(ツ)_/¯ appended', icon: 'reply' },
  { name: 'help', title: '/help', hint: 'List the available chat commands', icon: 'info' },
]

type TriggerKind = 'channel' | 'member' | 'command' | 'emoji'

type TriggerMatch = {
  kind: TriggerKind
  query: string
  start: number
  end: number
}

type TriggerItem =
  | { kind: 'channel'; key: string; channel: Channel; label: string; hint: string; emoji: string }
  | { kind: 'member'; key: string; member: Member; label: string; hint: string; emoji: string }
  | { kind: 'role'; key: string; role: ServerRole; label: string; hint: string; emoji: string }
  | { kind: 'command'; key: string; command: ComposerCommand }
  | { kind: 'emoji'; key: string; suggestion: EmojiSuggestion }

function detectComposerTrigger(text: string, caret: number): TriggerMatch | null {
  const before = text.slice(0, caret)
  if (/^\/[a-z]*$/i.test(before)) {
    return { kind: 'command', query: before.slice(1), start: 0, end: caret }
  }
  const emoji = before.match(/(?:^|\s):([a-z0-9_+-]{1,32})$/i)
  if (emoji) {
    return {
      kind: 'emoji',
      query: emoji[1],
      start: before.length - emoji[1].length - 1,
      end: caret,
    }
  }
  const channel = before.match(/(?:^|\s)#([\w-]{0,32})$/)
  if (channel) {
    return {
      kind: 'channel',
      query: channel[1],
      start: before.length - channel[1].length - 1,
      end: caret,
    }
  }
  const member = before.match(/(?:^|\s)@([\w.-]{0,32})$/)
  if (member) {
    return {
      kind: 'member',
      query: member[1],
      start: before.length - member[1].length - 1,
      end: caret,
    }
  }
  return null
}

function autoReplaceEmoji(text: string, caret: number): { text: string; caret: number } | null {
  const before = text.slice(0, caret)
  const match = before.match(/(^|\s):([a-z0-9_+-]{2,32}) $/i)
  if (!match) return null
  const emoji = EMOJI_SHORTCODES[match[2].toLowerCase()]
  if (!emoji) return null
  const start = caret - match[0].length
  const next = `${text.slice(0, start)}${match[1]}${emoji} ${text.slice(caret)}`
  return { text: next, caret: start + match[1].length + emoji.length + 1 }
}

function gifSource(value: string): string {
  if (GIF_MAP[value]) return GIF_MAP[value]
  const named = value.match(/gifs\/([a-z]+)\.gif/i)
  if (named && GIF_MAP[named[1]]) return GIF_MAP[named[1]]
  return value
}

function isAudioSrc(src: string): boolean {
  return src.startsWith('idb:audio:') || src.startsWith('data:audio/')
}

function InlineAttachment({ srcRef }: { srcRef: string }) {
  const resolved = useMediaSrc(srcRef)
  if (!resolved) return <span className="message-attachment-loading">Loading attachment…</span>
  if (isAudioSrc(srcRef)) {
    return <audio className="message-inline-audio" src={resolved} controls />
  }
  return isVideoSrc(srcRef) ? (
    <video className="message-inline-video" src={resolved} controls loop playsInline />
  ) : (
    <img className="message-inline-image" src={resolved} alt="Shared attachment" loading="lazy" />
  )
}

function ServerGifChoice({ gif, onPick }: { gif: ServerGif; onPick: () => void }) {
  const src = useMediaSrc(gif.src)
  return (
    <button
      type="button"
      className="gif-choice"
      onClick={onPick}
      disabled={!src}
      title={`Send ${gif.name}`}
    >
      {src ? <img src={src} alt={`${gif.name} GIF`} /> : <span className="gif-choice-loading" />}
      <span>{gif.name}</span>
    </button>
  )
}

function SoundboardChoice({ sound }: { sound: ServerSound }) {
  const src = useMediaSrc(sound.src)
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  return (
    <button
      type="button"
      className={`soundboard-choice ${playing ? 'is-playing' : ''}`}
      disabled={!src}
      title={playing ? `Playing ${sound.name}` : `Play ${sound.name}`}
      aria-label={playing ? `Pause ${sound.name}` : `Play ${sound.name}`}
      onClick={() => {
        const audio = audioRef.current
        if (!audio) return
        if (playing) {
          audio.pause()
          return
        }
        audio.currentTime = 0
        void audio.play()
      }}
    >
      <span className="soundboard-choice-icon">
        <Icon name={playing ? 'pause' : 'play'} size={13} />
      </span>
      <span className="soundboard-choice-copy">
        <strong>{sound.name}</strong>
        {sound.duration && sound.duration > 0 && <span>{sound.duration.toFixed(1)}s</span>}
      </span>
      <span className={`soundboard-choice-wave ${playing ? 'is-playing' : ''}`} aria-hidden="true">
        {Array.from({ length: 7 }, (_, index) => (
          <span key={index} />
        ))}
      </span>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        hidden
      />
    </button>
  )
}

const REFERENCE_TOKEN = /(@[a-zA-Z0-9_.-]{1,32}|#[a-z0-9][a-z0-9-]{0,31})/g

function roleMentionMatch(token: string, roles: ServerRole[]): ServerRole | undefined {
  if (!token.startsWith('@') || token.length < 2) return undefined
  const key = roleMentionToken(token.slice(1))
  return roles.find((role) => roleMentionToken(role.name) === key)
}

function renderPlainText(text: string, roles: ServerRole[] = []): ReactNode {
  const converted = convertEmojiShortcodes(text)
  return converted.split(REFERENCE_TOKEN).map((token, index) => {
    if (token.startsWith('@') && token.length > 1) {
      const role = roleMentionMatch(token, roles)
      if (role) {
        return (
          <span
            className="chat-role-mention"
            key={`role-mention-${index}`}
            style={{
              color: role.color,
              borderColor: `${role.color}4d`,
              background: `${role.color}1c`,
            }}
            title={`@${role.name} role`}
          >
            {token}
          </span>
        )
      }
      return (
        <span className="chat-mention" key={`mention-${index}`}>
          {token}
        </span>
      )
    }
    if (token.startsWith('#') && token.length > 1) {
      return (
        <span className="chat-channel-ref" key={`channel-${index}`}>
          {token}
        </span>
      )
    }
    return <span key={`plain-${index}`}>{token}</span>
  })
}

function renderLine(line: string, inlineImages: boolean, roles: ServerRole[] = []): ReactNode {
  if (line.startsWith('gif:')) {
    return (
      <img
        className="message-inline-image"
        src={gifSource(line.slice(4))}
        alt="Shared GIF"
        loading="lazy"
      />
    )
  }
  if (LOCAL_MEDIA_TEST.test(line.trim())) {
    return <InlineAttachment srcRef={line.trim()} />
  }
  const tokens = inlineImages ? line.split(IMAGE_URL) : [line]
  return tokens.map((token, tokenIndex) => {
    if (inlineImages && IMAGE_TEST.test(token.trim())) {
      return (
        <a
          key={`img-${tokenIndex}`}
          className="message-inline-image-link"
          href={token}
          target="_blank"
          rel="noreferrer"
        >
          <img className="message-inline-image" src={token} alt="Shared attachment" loading="lazy" />
        </a>
      )
    }
    const parts = token.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)
    return (
      <span key={`text-${tokenIndex}`}>
        {parts.map((part, i) => {
          if (part.startsWith('**') && part.endsWith('**')) {
            return <strong key={i}>{part.slice(2, -2)}</strong>
          }
          if (part.startsWith('`') && part.endsWith('`')) {
            return (
              <code key={i} className="md-code">
                {part.slice(1, -1)}
              </code>
            )
          }
          return <span key={i}>{renderPlainText(part, roles)}</span>
        })}
      </span>
    )
  })
}

export function renderRich(
  text: string,
  inlineImages: boolean,
  roles: ServerRole[] = [],
): ReactNode {
  return text.split('\n').map((line, lineIndex) => {
    if (!line.trim()) return <span key={lineIndex} className="md-break" />
    if (line.startsWith('# ')) {
      return (
        <span key={lineIndex} className="md-h1">
          {convertEmojiShortcodes(line.slice(2))}
        </span>
      )
    }
    return (
      <span key={lineIndex} className="md-line">
        {renderLine(line, inlineImages, roles)}
      </span>
    )
  })
}

function messagePreview(message: ChatMessage): string {
  if (message.content.startsWith('idb:audio:')) return 'Voice message'
  if (LOCAL_MEDIA_TEST.test(message.content.trim())) return 'Shared attachment'
  if (message.content.startsWith('gif:')) return 'Shared GIF'
  return message.content.replace(/\n/g, ' ')
}

function MessageRow({
  message,
  author,
  selfUsername,
  selfRoleIds,
  serverRoles,
  serverOwner,
  serverEmojis,
  onOpenMember,
  onToggleReaction,
  onTogglePin,
  onDeleteMessage,
  onReply,
  onNotify,
  canSend,
  canDeleteAny,
  canReact,
  canPin,
  showTimestamps,
  inlineImages,
}: {
  message: ChatMessage
  author: Member
  selfUsername: string
  selfRoleIds: string[]
  serverRoles: ServerRole[]
  serverOwner: string
  serverEmojis: ServerEmoji[]
  onOpenMember: (id: string) => void
  onToggleReaction: (messageId: string, pick: ReactionPick) => void
  onTogglePin: (messageId: string) => void
  onDeleteMessage: (messageId: string) => void
  onReply: (message: ChatMessage, author: Member) => void
  onNotify: (text: string) => void
  canSend: boolean
  canDeleteAny: boolean
  canReact: boolean
  canPin: boolean
  showTimestamps: boolean
  inlineImages: boolean
}) {
  const serverRoleIds = new Set(serverRoles.map((role) => role.id))
  const isDeleted = Boolean(message.deleted)
  const showDeletedOriginal = isDeleted && canDeleteAny
  const canDelete = !isDeleted && (author.username === selfUsername || canDeleteAny)
  const authorIsManager =
    author.username === serverOwner ||
    (author.serverRoles ?? []).some(
      (entry) =>
        serverRoleIds.has(entry.role.id) &&
        (entry.role.manage || entry.role.permissions?.administrator),
    )
  const mentionableRoles = serverRoles.filter((role) =>
    canMentionRole(role, authorIsManager),
  )
  const usernameMentioned =
    Boolean(selfUsername) &&
    author.username !== selfUsername &&
    mentionsUsername(message.content, selfUsername)
  const selfRoleSet = new Set(selfRoleIds)
  const roleMentioned =
    author.username !== selfUsername &&
    mentionableRoles.some(
      (role) => selfRoleSet.has(role.id) && mentionsRole(message.content, role),
    )
  const mentioned = !isDeleted && (usernameMentioned || roleMentioned)
  const [reactionAnchor, setReactionAnchor] = useState<{
    left: number
    right: number
    top: number
    bottom: number
  } | null>(null)
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null)

  const openReactionPicker = (button: HTMLButtonElement) => {
    const rect = button.getBoundingClientRect()
    setReactionAnchor({
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
    })
  }

  const openReactionPickerAt = (x: number, y: number) => {
    setReactionAnchor({ left: x, right: x, top: y, bottom: y })
  }

  const copyText = () => {
    const text = message.content
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(
        () => onNotify('Message copied'),
        () => onNotify('Could not copy the message'),
      )
      return
    }
    onNotify(text)
  }

  const copyId = () => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(message.id).then(
        () => onNotify('Message ID copied'),
        () => onNotify(message.id),
      )
      return
    }
    onNotify(message.id)
  }

  return (
    <div
      className={`message ${mentioned ? 'is-mentioned' : ''} ${
        isDeleted ? 'is-deleted' : ''
      } ${showDeletedOriginal ? 'is-deleted-visible' : ''}`}
      onContextMenu={(event) => {
        if (isDeleted || reactionAnchor) return
        event.preventDefault()
        setContextMenu({ x: event.clientX, y: event.clientY })
      }}
    >
      <button
        type="button"
        className="message-avatar"
        onClick={() => onOpenMember(author.id)}
        aria-label={`Open ${author.name}'s profile`}
      >
        <Avatar
          name={author.name}
          hue={author.hue}
          src={author.avatar}
          size={42}
          isSelf={author.isSelf}
          status={author.status}
          showStatus
          frame={author.avatarFrame}
        />
      </button>

      <div className="message-body">
        {message.replyTo && !isDeleted && (
          <div className="message-reply" aria-hidden="true">
            <span className="reply-arrow">
              <Icon name="reply" size={13} />
            </span>
            <span className="reply-author">@{message.replyTo.author}</span>
            <span className="reply-snippet">{message.replyTo.snippet}</span>
          </div>
        )}
        <div className="message-head">
          <button
            type="button"
            className="message-author"
            onClick={() => onOpenMember(author.id)}
          >
            <MemberName member={author} className="message-author-name" />
          </button>
          {message.pinned && !isDeleted && (
            <span className="message-pinned-mark" title="Pinned message">
              <Icon name="pin" size={12} />
            </span>
          )}
          {isDeleted && (
            <span
              className="message-deleted-badge"
              title={
                showDeletedOriginal
                  ? 'Deleted messages stay visible to staff'
                  : 'This message was deleted'
              }
            >
              <Icon name="trash" size={11} />
              {showDeletedOriginal ? 'Deleted · staff view' : 'Deleted'}
            </span>
          )}
          {mentioned && (
            <span className="message-mention-badge">
              <Icon name="at" size={10} />{' '}
              {roleMentioned && !usernameMentioned ? 'mentioned your role' : 'mentioned you'}
            </span>
          )}
          <span className="message-time">{showTimestamps ? message.time : ''}</span>
        </div>

        {isDeleted && !showDeletedOriginal ? (
          <div className="message-deleted-note">
            <Icon name="trash" size={13} />
            This message was deleted.
          </div>
        ) : (
          <>
            {message.content ? (
              <div className={`message-content ${isDeleted ? 'is-deleted' : ''}`}>
                {renderRich(message.content, inlineImages, mentionableRoles)}
              </div>
            ) : null}

            {message.sticker && (
              <div className="message-sticker" aria-label={`Sticker ${message.sticker}`}>
                {message.sticker}
              </div>
            )}
          </>
        )}

        {!isDeleted && message.reactions && message.reactions.length > 0 && (
          <div className="message-reactions">
            {message.reactions.map((reaction) => {
              const pickedByMe = Array.isArray(reaction.users)
                ? reaction.users.includes(selfUsername)
                : Boolean(reaction.mine)
              return (
              <button
                type="button"
                key={reaction.emoji}
                className={`reaction ${pickedByMe ? 'is-mine' : ''}`}
                title={
                  canReact
                    ? reaction.custom
                      ? `React with :${reaction.custom.name}:`
                      : `React with ${reaction.emoji}`
                    : 'You cannot add reactions here'
                }
                disabled={!canReact}
                onClick={() =>
                  onToggleReaction(message.id, {
                    emoji: reaction.emoji,
                    custom: reaction.custom,
                  })
                }
              >
                <ReactionFace reaction={reaction} />
                <span className="reaction-count">{reaction.count}</span>
              </button>
              )
            })}
            {canReact && (
              <button
                type="button"
                className={`reaction reaction-add ${reactionAnchor ? 'is-open' : ''}`}
                title="Add reaction"
                aria-label="Add reaction"
                aria-haspopup="dialog"
                onClick={(event) => openReactionPicker(event.currentTarget)}
              >
                <Icon name="smile" size={14} />
              </button>
            )}
          </div>
        )}
      </div>

      {!isDeleted && (
      <div className="message-tools">
        {canPin && (
          <button
            type="button"
            className="message-tool"
            title={message.pinned ? 'Unpin message' : 'Pin message'}
            aria-label={message.pinned ? 'Unpin message' : 'Pin message'}
            onClick={() => onTogglePin(message.id)}
          >
            <Icon name="pin" size={14} />
          </button>
        )}
        {canReact && (
          <button
            type="button"
            className="message-tool"
            title="Add reaction"
            aria-label="Add reaction"
            aria-haspopup="dialog"
            onClick={(event) => openReactionPicker(event.currentTarget)}
          >
            <Icon name="smile" size={14} />
          </button>
        )}
        {canDelete && (
          <button
            type="button"
            className="message-tool is-danger"
            title="Delete message"
            aria-label="Delete message"
            onClick={() => onDeleteMessage(message.id)}
          >
            <Icon name="trash" size={14} />
          </button>
        )}
      </div>
      )}

      {canReact && reactionAnchor && (
        <ReactionPicker
          anchorRect={reactionAnchor}
          serverEmojis={serverEmojis}
          onPick={(pick) => {
            setReactionAnchor(null)
            onToggleReaction(message.id, pick)
          }}
          onClose={() => setReactionAnchor(null)}
        />
      )}

      {contextMenu && (
        <MessageContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          author={author}
          pinned={Boolean(message.pinned)}
          canReply={canSend}
          canReact={canReact}
          canPin={canPin}
          canDelete={canDelete}
          onReply={() => onReply(message, author)}
          onReact={() => openReactionPickerAt(contextMenu.x, contextMenu.y)}
          onPin={() => onTogglePin(message.id)}
          onCopyText={copyText}
          onCopyId={copyId}
          onOpenProfile={() => onOpenMember(author.id)}
          onDelete={() => onDeleteMessage(message.id)}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  )
}

function VoiceVideo({
  stream,
  className,
}: {
  stream: MediaStream
  className?: string
}) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    video.srcObject = stream
    void video.play().catch(() => undefined)
    return () => {
      if (video.srcObject === stream) video.srcObject = null
    }
  }, [stream])

  return (
    <video
      ref={videoRef}
      className={className}
      autoPlay
      playsInline
      muted
      aria-label="Screen share"
    />
  )
}

function VoiceTile({
  participant,
  level,
}: {
  participant: VoiceParticipant
  level: number
}) {
  const speaking =
    participant.speaking ||
    (participant.isSelf && !participant.muted && level >= 10)
  return (
    <div
      className={`voice-tile ${participant.isSelf ? 'is-self' : ''} ${
        speaking ? 'is-speaking' : ''
      } ${participant.muted ? 'is-muted' : ''}`}
    >
      <span className="voice-tile-avatar">
        <Avatar
          name={participant.name}
          hue={participant.hue}
          src={participant.avatar}
          size={80}
          isSelf={participant.isSelf}
          frame={participant.avatarFrame}
        />
        {speaking && <span className="voice-tile-speaking-ring" aria-hidden="true" />}
      </span>
      <span className="voice-tile-label">
        <span className="voice-tile-name">{participant.name}</span>
        {participant.isSelf && <span className="voice-tile-you">You</span>}
        {participant.deafened && (
          <span className="voice-tile-muted" title="Headphones muted" aria-label="Headphones muted">
            <Icon name="headphonesOff" size={13} />
          </span>
        )}
        {participant.muted && (
          <span className="voice-tile-muted" title="Microphone muted" aria-label="Microphone muted">
            <Icon name="micOff" size={13} />
          </span>
        )}
      </span>
      {participant.sharing && <span className="voice-tile-live">LIVE</span>}
    </div>
  )
}

function VoiceStage({
  channel,
  connected,
  connecting,
  muted,
  deafened,
  level,
  participants,
  screenShareSupported,
  sharing,
  onJoin,
  onLeave,
  onToggleMute,
  onToggleDeafen,
  onToggleScreenShare,
  onToggleChat,
  chatOpen,
  canJoin = true,
  canSpeak = true,
  canShare = true,
  micAvailable = true,
}: {
  channel: Channel
  connected: boolean
  connecting: boolean
  muted: boolean
  deafened: boolean
  level: number
  participants: VoiceParticipant[]
  screenShareSupported: boolean
  sharing: boolean
  onJoin: () => void
  onLeave: () => void
  onToggleMute: () => void
  onToggleDeafen: () => void
  onToggleScreenShare: () => void
  onToggleChat: () => void
  chatOpen: boolean
  canJoin?: boolean
  canSpeak?: boolean
  canShare?: boolean
  micAvailable?: boolean
}) {
  const streaming = participants.filter(
    (participant) => participant.sharing && participant.screenStream,
  )

  return (
    <section
      className={`voice-stage ${connected ? 'is-connected' : ''} ${
        streaming.length > 0 ? 'has-stream' : ''
      }`}
      aria-label={`Voice chat ${channel.label}`}
    >
      <header className="voice-stage-head">
        <div className="voice-stage-title">
          <span className="voice-stage-title-icon" aria-hidden="true">
            <Icon name="volume" size={18} />
          </span>
          <strong>{channel.label}</strong>
          {connected && (
            <span className="voice-stage-count" title={`${participants.length} connected`}>
              {participants.length}
            </span>
          )}
          {connected && (!micAvailable || !canSpeak) && (
            <span className="voice-stage-listen">Listen only</span>
          )}
        </div>
        <div className="voice-stage-head-actions">
          <span className="voice-stage-privacy">
            <Icon name="lock" size={11} />
            Peer-to-peer · stays on this device
          </span>
          <button
            type="button"
            className={`voice-stage-chat ${chatOpen ? 'is-active' : ''}`}
            onClick={onToggleChat}
            title={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
            aria-pressed={chatOpen}
          >
            <Icon name="message" size={15} />
            <span>Chat</span>
          </button>
        </div>
      </header>

      {connected ? (
        <>
          <div className="voice-stage-body">
            {streaming.length > 0 && (
              <div className={`voice-stream-grid ${streaming.length > 1 ? 'is-multi' : ''}`}>
                {streaming.map((participant) => (
                  <figure className="voice-stream" key={`stream-${participant.peerId}`}>
                    {participant.screenStream && (
                      <VoiceVideo
                        stream={participant.screenStream}
                        className="voice-stream-video"
                      />
                    )}
                    <figcaption>
                      <span className="voice-stream-live">
                        <span /> LIVE
                      </span>
                      <strong>{participant.isSelf ? 'Your screen' : participant.name}</strong>
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            <div className={`voice-stage-grid ${streaming.length > 0 ? 'has-stream' : ''}`}>
              {participants.length > 0 ? (
                participants.map((participant) => (
                  <VoiceTile
                    key={participant.peerId}
                    participant={participant}
                    level={level}
                  />
                ))
              ) : (
                <div className="voice-stage-connecting">
                  <Icon name="refresh" size={16} />
                  Connecting to the room…
                </div>
              )}
            </div>
          </div>

          <footer className="voice-stage-footer">
            <div className="voice-stage-controls" role="group" aria-label="Voice controls">
              <button
                type="button"
                className={`voice-stage-control ${
                  muted || !micAvailable ? 'is-muted' : ''
                }`}
                onClick={onToggleMute}
                disabled={!canSpeak}
                title={
                  !canSpeak
                    ? 'Your role cannot speak'
                    : !micAvailable
                      ? 'Microphone unavailable — listen-only'
                      : muted
                        ? 'Unmute microphone'
                        : 'Mute microphone'
                }
                aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              >
                <Icon name={!canSpeak ? 'lock' : muted || !micAvailable ? 'micOff' : 'mic'} size={19} />
              </button>
              <button
                type="button"
                className={`voice-stage-control ${deafened ? 'is-muted' : ''}`}
                onClick={onToggleDeafen}
                title={deafened ? 'Undeafen' : 'Deafen'}
                aria-label={deafened ? 'Undeafen' : 'Deafen'}
              >
                <Icon name={deafened ? 'headphonesOff' : 'headphones'} size={19} />
              </button>
              <button
                type="button"
                className={`voice-stage-control ${sharing ? 'is-active' : ''}`}
                onClick={onToggleScreenShare}
                disabled={!screenShareSupported || !canShare}
                title={
                  !screenShareSupported
                    ? 'Screen sharing is not supported in this browser'
                    : !canShare
                      ? 'Your role cannot share video here'
                      : sharing
                        ? 'Stop screen share'
                        : 'Share your screen'
                }
                aria-label={sharing ? 'Stop screen share' : 'Share your screen'}
              >
                <Icon name={sharing ? 'close' : 'monitor'} size={19} />
              </button>
              <button
                type="button"
                className={`voice-stage-control ${chatOpen ? 'is-active' : ''}`}
                onClick={onToggleChat}
                title={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
                aria-label={chatOpen ? 'Hide channel chat' : 'Open channel chat'}
              >
                <Icon name="message" size={19} />
              </button>
              <span className="voice-stage-control-divider" aria-hidden="true" />
              <button
                type="button"
                className="voice-stage-leave"
                onClick={onLeave}
                title="Disconnect"
                aria-label="Disconnect"
              >
                <Icon name="phone" size={20} />
              </button>
            </div>
          </footer>
        </>
      ) : (
        <div className="voice-stage-empty">
          <span className="voice-stage-empty-icon" aria-hidden="true">
            <Icon name="volume" size={30} />
          </span>
          <strong>{channel.label}</strong>
          <span>
            No one is connected yet. Join the room to see everyone who comes online.
          </span>
          <button
            type="button"
            className="voice-stage-join"
            onClick={onJoin}
            disabled={connecting || !canJoin}
            title={canJoin ? undefined : 'Your role cannot join voice in this channel'}
          >
            <Icon name={connecting ? 'refresh' : canJoin ? 'phone' : 'lock'} size={16} />
            {connecting ? 'Connecting…' : canJoin ? 'Join voice' : 'No voice access'}
          </button>
        </div>
      )}
    </section>
  )
}

export function ChatView({
  channel,
  messages,
  membersById,
  onOpenMember,
  onSend,
  onToggleReaction,
  onTogglePin,
  onDeleteMessage,
  canDeleteAny = false,
  canReact = true,
  canPin = true,
  canSendVoiceMessages = true,
  onNotify,
  onToggleMembers,
  membersOpen,
  chat,
  fontSize,
  language,
  serverGifs = [],
  serverEmojis = [],
  serverSounds = [],
  selfMember,
  voiceConnected = false,
  voiceMuted = false,
  voiceMicAvailable = true,
  voiceConnecting = false,
  voiceLevel = 0,
  voiceDeafened = false,
  voiceParticipants = [],
  voiceSharing = false,
  voiceChatOpen = false,
  onJoinVoice,
  onLeaveVoice,
  onToggleVoiceMute,
  onToggleVoiceDeafen,
  onToggleVoiceScreenShare,
  onToggleVoiceChat,
  channels = [],
  onNavigateChannel,
  serverRoles = [],
  serverOwner = '',
  selfServerRoleIds = [],
  canSend = true,
  canAttach = true,
  canConnectVoice = true,
  canSpeak = true,
  canShareScreen = true,
}: {
  channel: Channel
  messages: ChatMessage[]
  membersById: Record<string, Member>
  onOpenMember: (id: string) => void
  onSend: (text: string, replyTo?: { author: string; snippet: string }) => void
  onToggleReaction: (messageId: string, pick: ReactionPick) => void
  onTogglePin: (messageId: string) => void
  onDeleteMessage: (messageId: string) => void
  canDeleteAny?: boolean
  canReact?: boolean
  canPin?: boolean
  canSendVoiceMessages?: boolean
  onNotify: (text: string) => void
  onToggleMembers: () => void
  membersOpen: boolean
  chat: ChatSettings
  fontSize: number
  language: LanguageId
  serverGifs?: ServerGif[]
  serverEmojis?: ServerEmoji[]
  serverSounds?: ServerSound[]
  selfMember: Member
  voiceConnected?: boolean
  voiceMuted?: boolean
  voiceMicAvailable?: boolean
  voiceConnecting?: boolean
  voiceLevel?: number
  voiceDeafened?: boolean
  voiceParticipants?: VoiceParticipant[]
  voiceSharing?: boolean
  voiceChatOpen?: boolean
  onJoinVoice?: () => void
  onLeaveVoice?: () => void
  onToggleVoiceMute?: () => void
  onToggleVoiceDeafen?: () => void
  onToggleVoiceScreenShare?: () => void
  onToggleVoiceChat?: () => void
  channels?: Channel[]
  onNavigateChannel?: (channel: Channel) => void
  serverRoles?: ServerRole[]
  serverOwner?: string
  selfServerRoleIds?: string[]
  canSend?: boolean
  canAttach?: boolean
  canConnectVoice?: boolean
  canSpeak?: boolean
  canShareScreen?: boolean
}) {
  const [draft, setDraft] = useState('')
  const [replyTarget, setReplyTarget] = useState<{ author: string; snippet: string } | null>(null)
  const [trigger, setTrigger] = useState<TriggerMatch | null>(null)
  const [triggerIndex, setTriggerIndex] = useState(0)
  const [triggerClosing, setTriggerClosing] = useState(false)
  const triggerTimer = useRef<number | null>(null)
  const emojiPanel = useAnimatedFlag()
  const gifPanel = useAnimatedFlag()
  const soundPanel = useAnimatedFlag()
  const pinsPanel = useAnimatedFlag()
  const [uploading, setUploading] = useState(false)
  const [recording, setRecording] = useState(false)
  const [recordSeconds, setRecordSeconds] = useState(0)
  const [micRequesting, setMicRequesting] = useState(false)
  const [recentEmoji, setRecentEmoji] = useState<string[]>(readRecentEmoji)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const recordTimer = useRef<number | null>(null)
  const recordTicker = useRef<number | null>(null)
  const micRequestRef = useRef(0)
  const discardRecording = useRef(false)
  const isVoiceChannel = channel.kind === 'voice'
  const isPostChannel = channel.kind === 'post'

  const closeTriggerMenu = useCallback((immediate = false) => {
    if (immediate) {
      if (triggerTimer.current !== null) {
        window.clearTimeout(triggerTimer.current)
        triggerTimer.current = null
      }
      setTrigger(null)
      setTriggerIndex(0)
      setTriggerClosing(false)
      return
    }
    if (triggerTimer.current !== null) return
    setTriggerClosing(true)
    triggerTimer.current = window.setTimeout(() => {
      triggerTimer.current = null
      setTrigger(null)
      setTriggerIndex(0)
      setTriggerClosing(false)
    }, closeDelay())
  }, [])

  const openTriggerMenu = useCallback(
    (next: TriggerMatch | null) => {
      if (!next) {
        closeTriggerMenu()
        return
      }
      if (triggerTimer.current !== null) {
        window.clearTimeout(triggerTimer.current)
        triggerTimer.current = null
      }
      setTriggerClosing(false)
      setTrigger(next)
      setTriggerIndex(0)
    },
    [closeTriggerMenu],
  )

  const hideComposerPanels = useCallback(
    (except?: 'emoji' | 'gif' | 'sound' | 'pins') => {
      if (except !== 'emoji') emojiPanel.hide()
      if (except !== 'gif') gifPanel.hide()
      if (except !== 'sound') soundPanel.hide()
      if (except !== 'pins') pinsPanel.hide()
    },
    [emojiPanel.hide, gifPanel.hide, soundPanel.hide, pinsPanel.hide],
  )

  const toggleComposerPanel = useCallback(
    (which: 'emoji' | 'gif' | 'sound' | 'pins') => {
      hideComposerPanels(which)
      const panels = {
        emoji: emojiPanel,
        gif: gifPanel,
        sound: soundPanel,
        pins: pinsPanel,
      }
      panels[which].toggle()
    },
    [emojiPanel, gifPanel, soundPanel, pinsPanel, hideComposerPanels],
  )

  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [channel.id, messages.length])

  useEffect(() => {
    const el = inputRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`
  }, [draft, recording])

  useEffect(() => {
    return () => {
      micRequestRef.current += 1
      if (recordTimer.current) window.clearTimeout(recordTimer.current)
      if (recordTicker.current) window.clearInterval(recordTicker.current)
      discardRecording.current = true
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    }
  }, [])

  useEffect(() => {
    emojiPanel.reset()
    gifPanel.reset()
    soundPanel.reset()
    pinsPanel.reset()
    closeTriggerMenu(true)
    setReplyTarget(null)
    micRequestRef.current += 1
    setMicRequesting(false)
    if (!recording) return
    discardRecording.current = true
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
    // The channel changed mid-recording, so the clip is discarded instead of
    // being sent to a room the recording did not start in.
  }, [channel.id])

  useEffect(() => {
    if (
      !emojiPanel.open &&
      !gifPanel.open &&
      !soundPanel.open &&
      !pinsPanel.open &&
      !trigger
    ) {
      return
    }
    const onDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (
        target.closest(
          '.composer, .composer-popover, .composer-trigger-menu, .pinned-panel, .chat-header-actions',
        )
      ) {
        return
      }
      hideComposerPanels()
      closeTriggerMenu()
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [
    emojiPanel.open,
    gifPanel.open,
    soundPanel.open,
    pinsPanel.open,
    trigger,
    hideComposerPanels,
    closeTriggerMenu,
  ])

  const startReply = useCallback((message: ChatMessage, author: Member) => {
    setReplyTarget({
      author: author.username,
      snippet: messagePreview(message).slice(0, 96),
    })
    window.requestAnimationFrame(() => inputRef.current?.focus())
  }, [])

  const rendered = useMemo(() => {
    return messages.map((message) => {
      const author =
        membersById[message.authorId] ??
        ({
          id: message.authorId,
          name: 'Unknown user',
          username: 'unknown',
          role: 'MEMBER',
          roleColor: '#ffffff',
          nameScope: 'server',
          badges: [],
          status: 'offline',
          hue: 210,
        } as Member)
      return (
        <MessageRow
          key={message.id}
          message={message}
          author={author}
          selfUsername={selfMember.username}
          selfRoleIds={selfServerRoleIds}
          serverRoles={serverRoles}
          serverOwner={serverOwner}
          serverEmojis={serverEmojis}
          onOpenMember={onOpenMember}
          onToggleReaction={onToggleReaction}
          onTogglePin={onTogglePin}
          onDeleteMessage={onDeleteMessage}
          onReply={startReply}
          onNotify={onNotify}
          canSend={canSend}
          canDeleteAny={canDeleteAny}
          canReact={canReact}
          canPin={canPin}
          showTimestamps={chat.showTimestamps}
          inlineImages={chat.inlineImages}
        />
      )
    })
  }, [
    messages,
    membersById,
    onOpenMember,
    onToggleReaction,
    onTogglePin,
    onDeleteMessage,
    startReply,
    onNotify,
    canSend,
    canDeleteAny,
    canReact,
    canPin,
    chat.showTimestamps,
    chat.inlineImages,
    selfMember.username,
    selfServerRoleIds,
    serverRoles,
    serverOwner,
    serverEmojis,
  ])

  const pinnedMessages = messages.filter((message) => message.pinned)

  const selfIsManager =
    selfMember.username === serverOwner ||
    serverRoles.some(
      (role) =>
        selfServerRoleIds.includes(role.id) &&
        (role.manage || role.permissions?.administrator),
    )

  const triggerItems = useMemo<TriggerItem[]>(() => {
    if (!trigger) return []
    const query = trigger.query.toLowerCase()
    if (trigger.kind === 'channel') {
      return channels
        .filter((channel) => channel.label.toLowerCase().includes(query))
        .slice(0, 8)
        .map((channel) => ({
          kind: 'channel',
          key: channel.id,
          channel,
          label: `#${channel.label}`,
          hint:
            channel.kind === 'voice'
              ? 'Voice room'
              : channel.kind === 'post'
                ? 'Posts channel'
                : 'Text channel',
          emoji: channel.emoji,
        }))
    }
    if (trigger.kind === 'member') {
      const memberItems: TriggerItem[] = Object.values(membersById)
        .filter(
          (member) =>
            member.username.toLowerCase().includes(query) ||
            member.name.toLowerCase().includes(query),
        )
        .sort((a, b) => Number(b.isSelf ?? false) - Number(a.isSelf ?? false))
        .slice(0, 6)
        .map((member) => ({
          kind: 'member',
          key: `member-${member.id}`,
          member,
          label: `@${member.username}`,
          hint: `${member.name} · ${member.role}`,
          emoji: '',
        }))
      const roleItems: TriggerItem[] = serverRoles
        .filter((role) => canMentionRole(role, selfIsManager))
        .filter((role) => role.name.toLowerCase().includes(query))
        .slice(0, 4)
        .map((role) => ({
          kind: 'role',
          key: `role-${role.id}`,
          role,
          label: `@${role.name.trim().replace(/\s+/g, '-')}`,
          hint: `Role · ${role.name}`,
          emoji: '@',
        }))
      return [...memberItems, ...roleItems]
    }
    if (trigger.kind === 'command') {
      return COMPOSER_COMMANDS.filter((command) => command.name.startsWith(query)).map(
        (command) => ({ kind: 'command', key: command.name, command }),
      )
    }
    return findEmojiShortcodes(query, 8).map((suggestion) => ({
      kind: 'emoji',
      key: suggestion.name,
      suggestion,
    }))
  }, [trigger, channels, membersById, serverRoles, selfIsManager])

  const activeTriggerIndex = Math.min(triggerIndex, Math.max(0, triggerItems.length - 1))

  const placeCaret = (position: number) => {
    requestAnimationFrame(() => {
      const input = inputRef.current
      if (!input) return
      input.focus()
      input.setSelectionRange(position, position)
    })
  }

  const replaceTrigger = (replacement: string, navigate?: Channel) => {
    if (!trigger) return
    const start = trigger.start
    const end = trigger.end
    const next = `${draft.slice(0, start)}${replacement}${draft.slice(end)}`
    setDraft(next)
    closeTriggerMenu()
    placeCaret(start + replacement.length)
    if (navigate) {
      const onlyReference =
        draft.slice(0, start).trim() === '' && draft.slice(end).trim() === ''
      if (onlyReference) setDraft('')
      onNavigateChannel?.(navigate)
    }
  }

  const runCommand = (raw: string): boolean => {
    const body = raw.trim().replace(/^\//, '')
    const [name, ...restParts] = body.split(/\s+/)
    const rest = restParts.join(' ')
    const closeOverlays = () => {
      hideComposerPanels()
      closeTriggerMenu()
    }
    switch (name.toLowerCase()) {
      case 'soundboard':
        closeOverlays()
        soundPanel.show()
        setDraft('')
        return true
      case 'gif':
        closeOverlays()
        gifPanel.show()
        setDraft('')
        return true
      case 'emoji':
        closeOverlays()
        emojiPanel.show()
        setDraft('')
        return true
      case 'join':
      case 'voice':
        if (!isVoiceChannel) {
          onNotify('Join a voice channel first, then use /join.')
          return true
        }
        if (!canConnectVoice) {
          onNotify('You do not have permission to join voice in this channel.')
          return true
        }
        closeOverlays()
        setDraft('')
        onJoinVoice?.()
        return true
      case 'leave':
        if (!voiceConnected) {
          onNotify('You are not in a voice room.')
          return true
        }
        closeOverlays()
        setDraft('')
        onLeaveVoice?.()
        return true
      case 'mute':
        if (!voiceConnected) {
          onNotify('Join a voice room before using /mute.')
          return true
        }
        closeOverlays()
        setDraft('')
        onToggleVoiceMute?.()
        return true
      case 'shrug': {
        const text = `${rest ? `${rest} ` : ''}¯\\_(ツ)_/¯`
        if (!canSend) {
          onNotify('You do not have permission to send messages here.')
          return true
        }
        onSend(text)
        closeOverlays()
        setDraft('')
        return true
      }
      case 'help':
        onNotify('Commands: /soundboard, /gif, /emoji, /join, /leave, /mute, /shrug')
        closeOverlays()
        setDraft('')
        return true
      default:
        onNotify(`Unknown command /${name || '…'}. Try /help.`)
        return false
    }
  }

  const applyTriggerItem = (item: TriggerItem) => {
    if (item.kind === 'channel') {
      replaceTrigger(`#${item.channel.label} `, item.channel)
      return
    }
    if (item.kind === 'member') {
      replaceTrigger(`@${item.member.username} `)
      return
    }
    if (item.kind === 'role') {
      replaceTrigger(`@${item.role.name.trim().replace(/\s+/g, '-')} `)
      return
    }
    if (item.kind === 'emoji') {
      setRecentEmoji((prev) => {
        const next = [item.suggestion.emoji, ...prev.filter((entry) => entry !== item.suggestion.emoji)].slice(0, 8)
        try {
          localStorage.setItem(EMOJI_RECENT_KEY, JSON.stringify(next))
        } catch {
          /* storage unavailable */
        }
        return next
      })
      replaceTrigger(item.suggestion.emoji)
      return
    }
    const executed = runCommand(`/${item.command.name}`)
    if (!executed) closeTriggerMenu()
  }

  const updateDraft = (value: string, caret: number) => {
    const replaced = autoReplaceEmoji(value, caret)
    if (replaced) {
      setDraft(replaced.text)
      closeTriggerMenu()
      placeCaret(replaced.caret)
      return
    }
    const nextTrigger = detectComposerTrigger(value, caret)
    setDraft(value)
    if (nextTrigger) {
      openTriggerMenu(nextTrigger)
      hideComposerPanels()
    } else {
      closeTriggerMenu()
    }
  }

  const submit = () => {
    const text = convertEmojiShortcodes(draft.trim())
    if (!text) return
    if (text.startsWith('/')) {
      runCommand(text)
      return
    }
    if (!canSend) {
      onNotify('You do not have permission to send messages in this channel.')
      return
    }
    onSend(text, replyTarget ?? undefined)
    setDraft('')
    setReplyTarget(null)
    closeTriggerMenu()
    inputRef.current?.focus()
  }

  const insertEmoji = (emoji: string) => {
    setRecentEmoji((prev) => {
      const next = [emoji, ...prev.filter((entry) => entry !== emoji)].slice(0, 8)
      try {
        localStorage.setItem(EMOJI_RECENT_KEY, JSON.stringify(next))
      } catch {
        /* storage unavailable */
      }
      return next
    })
    const input = inputRef.current
    if (!input) {
      setDraft((prev) => prev + emoji)
      return
    }
    const start = input.selectionStart ?? draft.length
    const end = input.selectionEnd ?? draft.length
    const next = `${draft.slice(0, start)}${emoji}${draft.slice(end)}`
    setDraft(next)
    requestAnimationFrame(() => {
      input.focus()
      const cursor = start + emoji.length
      input.setSelectionRange(cursor, cursor)
    })
  }

  const sendGif = (id: string) => {
    if (!canSend) {
      onNotify('You do not have permission to send messages here.')
      gifPanel.hide()
      return
    }
    onSend(`gif:${id}`)
    gifPanel.hide()
  }

  const uploadFile = async (file: File) => {
    if (!canSend || !canAttach) {
      onNotify(
        !canSend
          ? 'You do not have permission to send messages here.'
          : 'You do not have permission to attach files here.',
      )
      return
    }
    setUploading(true)
    try {
      if (file.type.startsWith('audio/')) {
        if (file.size > 8 * 1024 * 1024) {
          onNotify('That audio file is too large — keep it under 8 MB.')
          return
        }
        const ref = await putMedia(file, 'audio')
        onSend(ref)
        onNotify('Audio uploaded')
        return
      }
      const ref = await prepareMedia(file, 'chat')
      onSend(ref)
      onNotify('File uploaded')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not upload that file.')
    } finally {
      setUploading(false)
    }
  }

  const clearRecordingTimers = () => {
    if (recordTimer.current) {
      window.clearTimeout(recordTimer.current)
      recordTimer.current = null
    }
    if (recordTicker.current) {
      window.clearInterval(recordTicker.current)
      recordTicker.current = null
    }
  }

  const startRecording = async () => {
    if (recording || micRequesting) return
    const requestId = ++micRequestRef.current
    setMicRequesting(true)
    const timeout = window.setTimeout(() => {
      if (micRequestRef.current !== requestId) return
      micRequestRef.current += 1
      setMicRequesting(false)
      onNotify('Microphone access is taking too long — check the browser permission prompt.')
    }, 12000)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (micRequestRef.current !== requestId) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      discardRecording.current = false
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = async () => {
        const shouldSend = !discardRecording.current
        discardRecording.current = false
        stream.getTracks().forEach((track) => track.stop())
        recorderRef.current = null
        setRecording(false)
        setRecordSeconds(0)
        clearRecordingTimers()
        if (!chunksRef.current.length) {
          if (shouldSend) onNotify('No audio was captured — try recording again.')
          return
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        chunksRef.current = []
        if (!shouldSend) {
          onNotify('Voice message discarded')
          return
        }
        try {
          const ref = await putMedia(blob, 'audio')
          onSend(ref)
          onNotify('Voice message sent')
        } catch {
          onNotify('Could not save that voice message.')
        }
      }
      recorder.start()
      recorderRef.current = recorder
      setRecording(true)
      setRecordSeconds(0)
      recordTicker.current = window.setInterval(() => {
        setRecordSeconds((prev) => Math.min(59, prev + 1))
      }, 1000)
      recordTimer.current = window.setTimeout(() => {
        discardRecording.current = false
        if (recorder.state === 'recording') recorder.stop()
      }, 60000)
    } catch {
      if (micRequestRef.current !== requestId) return
      onNotify('Microphone access was blocked — allow it to record a voice message.')
    } finally {
      window.clearTimeout(timeout)
      if (micRequestRef.current === requestId) setMicRequesting(false)
    }
  }

  const finishRecording = (send: boolean) => {
    discardRecording.current = !send
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop()
    }
  }

  const handleMicButton = () => {
    if (isVoiceChannel) {
      if (!canConnectVoice) {
        onNotify('You do not have permission to join voice in this channel.')
        return
      }
      if (voiceConnected && !canSpeak) {
        onNotify('Your role cannot speak in this channel.')
        return
      }
      if (voiceConnected) {
        onToggleVoiceMute?.()
      } else {
        onJoinVoice?.()
      }
      return
    }
    if (!canSend || !canSendVoiceMessages) {
      onNotify('You do not have permission to send voice messages here.')
      return
    }
    void startRecording()
  }

  const micLabel = isVoiceChannel
    ? !canConnectVoice
      ? 'You do not have permission to join voice here'
      : voiceConnected && !canSpeak
        ? 'Your role cannot speak in this channel'
        : voiceConnecting
          ? 'Connecting voice chat…'
          : voiceConnected
            ? voiceMuted
              ? 'Unmute voice chat'
              : 'Mute voice chat'
            : 'Join voice chat'
    : !canSend || !canSendVoiceMessages
      ? 'You do not have permission to send voice messages here'
      : micRequesting
        ? 'Waiting for microphone permission…'
        : recording
          ? 'Stop recording'
          : 'Record a voice message'

  return (
    <section
      className={`chat ${isVoiceChannel ? 'is-voice-channel' : ''} ${
        isVoiceChannel && voiceChatOpen ? 'is-chat-open' : ''
      }`}
      aria-label={`${isVoiceChannel ? 'Voice channel' : isPostChannel ? 'Posts' : '#'} ${channel.label}`}
      style={{ '--chat-font-size': `${fontSize}px` } as CSSProperties}
    >
      <header className="chat-header">
        <span
          className={`chat-header-icon ${isVoiceChannel ? 'is-voice' : isPostChannel ? 'is-post' : ''}`}
        >
          {isVoiceChannel ? (
            <Icon name="volume" size={16} />
          ) : isPostChannel ? (
            <Icon name="fileText" size={16} />
          ) : (
            '#'
          )}
        </span>
        <span className="chat-header-name">{channel.label}</span>
        <span className="chat-header-topic">
          {isVoiceChannel
            ? 'Live voice room — your microphone only opens when you join.'
            : isPostChannel
              ? 'Long-form posts, guides and updates.'
              : 'Welcome to DihSeek — be kind, hang out, and have fun.'}
        </span>
        {isVoiceChannel && (
          <span className={`chat-header-voice-chip ${voiceConnected ? 'is-live' : ''}`}>
            <span />
            {voiceConnected
              ? !voiceMicAvailable
                ? 'Listen only'
                : voiceMuted
                  ? 'Muted'
                  : 'Connected'
              : 'Voice room'}
          </span>
        )}
        <div className="chat-header-actions">
          {isVoiceChannel && (
            <IconButton
              icon="message"
              label={voiceChatOpen ? 'Hide channel chat' : 'Open channel chat'}
              onClick={() => onToggleVoiceChat?.()}
              active={voiceChatOpen}
              size={17}
            />
          )}
          <IconButton
            icon="pin"
            label={pinsPanel.open ? 'Hide pinned messages' : 'Pinned messages'}
            onClick={() => toggleComposerPanel('pins')}
            active={pinsPanel.open}
            size={17}
          />
          <IconButton
            icon="users"
            label={membersOpen ? 'Hide member list' : 'Show member list'}
            onClick={onToggleMembers}
            active={membersOpen}
            size={17}
          />
        </div>
      </header>

      {pinsPanel.open && (
        <div
          className={`pinned-panel ${pinsPanel.closing ? 'is-closing' : ''}`}
          role="dialog"
          aria-label="Pinned messages"
        >
          <div className="pinned-head">
            <span>Pinned messages</span>
            <button
              type="button"
              className="pinned-close"
              aria-label="Close pinned messages"
              onClick={pinsPanel.hide}
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          {pinnedMessages.length === 0 ? (
            <p className="pinned-empty">
              {canPin
                ? 'No pinned messages yet. Hover a message and press the pin icon to keep it here.'
                : 'No pinned messages here yet.'}
            </p>
          ) : (
            <div className="pinned-list">
              {pinnedMessages.map((message) => {
                const author = membersById[message.authorId]
                return (
                  <div className="pinned-item" key={message.id}>
                    <span className="pinned-author">{author?.name ?? 'Unknown user'}</span>
                    <span className="pinned-preview">{messagePreview(message)}</span>
                    {canPin && (
                      <button
                        type="button"
                        className="pinned-unpin"
                        onClick={() => onTogglePin(message.id)}
                        title="Unpin message"
                        aria-label="Unpin message"
                      >
                        <Icon name="close" size={12} />
                      </button>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {isVoiceChannel && (
        <div className="voice-room-stage">
          <VoiceStage
            channel={channel}
            connected={voiceConnected}
            connecting={voiceConnecting}
            muted={voiceMuted}
            deafened={voiceDeafened}
            level={voiceLevel}
            participants={voiceParticipants}
            screenShareSupported={Boolean(navigator.mediaDevices?.getDisplayMedia)}
            sharing={voiceSharing}
            chatOpen={voiceChatOpen}
            onJoin={() => onJoinVoice?.()}
            onLeave={() => onLeaveVoice?.()}
            onToggleMute={() => onToggleVoiceMute?.()}
            onToggleDeafen={() => onToggleVoiceDeafen?.()}
            onToggleScreenShare={() => onToggleVoiceScreenShare?.()}
            onToggleChat={() => onToggleVoiceChat?.()}
            canJoin={canConnectVoice}
            canSpeak={canSpeak}
            canShare={canShareScreen}
            micAvailable={voiceMicAvailable}
          />
        </div>
      )}

      {isVoiceChannel && voiceChatOpen && (
        <div className="voice-chat-bar">
          <span>
            <Icon name="hash" size={13} /> Channel chat
          </span>
          <button
            type="button"
            onClick={() => onToggleVoiceChat?.()}
            title="Hide channel chat"
            aria-label="Hide channel chat"
          >
            <Icon name="close" size={13} />
          </button>
        </div>
      )}

      <div className="messages" ref={scrollRef}>
        {!isVoiceChannel && (
          <div className="channel-intro">
            <div className={`channel-intro-icon ${isPostChannel ? 'is-post' : ''}`}>
              {isPostChannel ? <Icon name="fileText" size={18} /> : '#'}
            </div>
            <h2>{isPostChannel ? `${channel.label} posts` : `Welcome to #${channel.label}!`}</h2>
            <p>
              {isPostChannel
                ? `Read and share longer updates in this ${channel.label} channel.`
                : `This is the start of the #${channel.label} channel. Pull up a chair, say hi and make yourself at home.`}
            </p>
          </div>
        )}

        {(messages.length > 0 || !isVoiceChannel) && (
          <div className="date-divider">
            <span>
              {new Date().toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-US', {
                month: 'long',
                day: 'numeric',
                year: 'numeric',
              })}
            </span>
          </div>
        )}

        {rendered}

        {messages.length === 0 && (
          <div className={`chat-empty ${isVoiceChannel ? 'is-voice' : ''}`}>
            <span>{isVoiceChannel ? '🎙️' : '💬'}</span>
            <p>
              {isVoiceChannel
                ? voiceConnected
                  ? 'No text messages in this voice room yet. Voice audio stays on this device.'
                  : 'No text messages in this voice room yet. Join the call to start talking.'
                : 'No messages here yet. Be the first to say something.'}
            </p>
          </div>
        )}
      </div>

      {trigger && triggerItems.length > 0 && (
        <div
          className={`composer-trigger-menu ${triggerClosing ? 'is-closing' : ''}`}
          role="listbox"
          aria-label={
            trigger.kind === 'channel'
              ? 'Channel suggestions'
              : trigger.kind === 'member'
                ? 'Member and role suggestions'
                : trigger.kind === 'command'
                  ? 'Command suggestions'
                  : 'Emoji suggestions'
          }
        >
          <div className="composer-trigger-head">
            <span>
              {trigger.kind === 'channel'
                ? 'Jump to a channel'
                : trigger.kind === 'member'
                  ? 'Mention a member or role'
                  : trigger.kind === 'command'
                    ? 'Commands'
                    : 'Emoji'}
            </span>
            <kbd>Esc</kbd>
          </div>
          <div className="composer-trigger-list">
            {triggerItems.map((item, index) => (
              <button
                key={item.key}
                type="button"
                role="option"
                aria-selected={index === activeTriggerIndex}
                className={`composer-trigger-item ${index === activeTriggerIndex ? 'is-active' : ''}`}
                onMouseDown={(event) => {
                  event.preventDefault()
                  applyTriggerItem(item)
                }}
                onMouseEnter={() => setTriggerIndex(index)}
              >
                {item.kind === 'emoji' ? (
                  <span className="trigger-emoji">{item.suggestion.emoji}</span>
                ) : item.kind === 'member' ? (
                  <span
                    className="trigger-member-dot"
                    style={{ background: item.member.roleColor }}
                  />
                ) : item.kind === 'role' ? (
                  <span
                    className="trigger-role-badge"
                    style={{ background: `${item.role.color}22`, color: item.role.color }}
                  >
                    @
                  </span>
                ) : item.kind === 'command' ? (
                  <span className="trigger-icon">
                    <Icon name={item.command.icon} size={14} />
                  </span>
                ) : (
                  <span className="trigger-emoji">{item.emoji}</span>
                )}
                <span className="trigger-copy">
                  <strong>
                    {item.kind === 'emoji'
                      ? `:${item.suggestion.name}:`
                      : item.kind === 'command'
                        ? item.command.title
                        : item.label}
                  </strong>
                  <span>
                    {item.kind === 'command'
                      ? item.command.hint
                      : item.kind === 'emoji'
                        ? `Insert ${item.suggestion.emoji}`
                        : item.hint}
                  </span>
                </span>
                {item.kind === 'channel' && <span className="trigger-tag">Jump</span>}
              </button>
            ))}
          </div>
          <div className="composer-trigger-foot">
            <span>↑↓ navigate</span>
            <span>Enter choose</span>
            <span>Esc close</span>
          </div>
        </div>
      )}

      {emojiPanel.open && (
        <div
          className={`composer-popover emoji-popover ${emojiPanel.closing ? 'is-closing' : ''}`}
          role="dialog"
          aria-label="Emoji picker"
        >
          <div className="composer-popover-head">
            <div>
              <strong>Emoji</strong>
              <span>Quick reactions for this chat</span>
            </div>
            <button
              type="button"
              className="composer-popover-close"
              onClick={emojiPanel.hide}
              aria-label="Close emoji picker"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          <div className="emoji-scroll">
            {recentEmoji.length > 0 && (
              <div className="emoji-section">
                <span className="emoji-section-label">Recently used</span>
                <div className="emoji-grid">
                  {recentEmoji.map((emoji) => (
                    <button
                      type="button"
                      key={`recent-${emoji}`}
                      className="emoji-choice"
                      onClick={() => insertEmoji(emoji)}
                      aria-label={`Insert ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {EMOJI_GROUPS.map((group) => (
              <div className="emoji-section" key={group.id}>
                <span className="emoji-section-label">{group.label}</span>
                <div className="emoji-grid">
                  {group.emoji.map((emoji) => (
                    <button
                      type="button"
                      key={`${group.id}-${emoji}`}
                      className="emoji-choice"
                      onClick={() => insertEmoji(emoji)}
                      aria-label={`Insert ${emoji}`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {gifPanel.open && (
        <div
          className={`composer-popover gif-popover ${gifPanel.closing ? 'is-closing' : ''}`}
          role="dialog"
          aria-label="GIF picker"
        >
          <div className="composer-popover-head">
            <div>
              <strong>GIFs</strong>
              <span>Send a looping reaction</span>
            </div>
            <button
              type="button"
              className="composer-popover-close"
              onClick={gifPanel.hide}
              aria-label="Close GIF picker"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          <div className="gif-grid">
            {GIF_PRESETS.map((gif) => (
              <button
                type="button"
                key={gif.label}
                className="gif-choice"
                onClick={() => sendGif(gif.id)}
                title={`Send ${gif.label} GIF`}
              >
                <img src={gif.src} alt={`${gif.label} GIF`} />
                <span>{gif.label}</span>
              </button>
            ))}
            {serverGifs.map((gif) => (
              <ServerGifChoice
                key={gif.id}
                gif={gif}
                onPick={() => {
                  if (!canSend) {
                    onNotify('You do not have permission to send messages here.')
                    gifPanel.hide()
                    return
                  }
                  onSend(gif.src)
                  gifPanel.hide()
                }}
              />
            ))}
          </div>
          {serverGifs.length > 0 && (
            <span className="gif-note">Server images & GIFs</span>
          )}
        </div>
      )}

      {soundPanel.open && (
        <div
          className={`composer-popover sound-popover ${soundPanel.closing ? 'is-closing' : ''}`}
          role="dialog"
          aria-label="Soundboard"
        >
          <div className="composer-popover-head">
            <div>
              <strong>Soundboard</strong>
              <span>
                {serverSounds.length} local clip{serverSounds.length === 1 ? '' : 's'}
              </span>
            </div>
            <button
              type="button"
              className="composer-popover-close"
              onClick={soundPanel.hide}
              aria-label="Close soundboard"
            >
              <Icon name="close" size={14} />
            </button>
          </div>
          {serverSounds.length > 0 ? (
            <>
              <div className="soundboard-list">
                {serverSounds.map((sound) => (
                  <SoundboardChoice key={sound.id} sound={sound} />
                ))}
              </div>
              <span className="soundboard-foot">Clips play locally in your room.</span>
            </>
          ) : (
            <div className="soundboard-empty">
              <Icon name="volume" size={18} />
              <strong>No sounds yet</strong>
              <span>Add clips in Server settings → Soundboard.</span>
            </div>
          )}
        </div>
      )}

      {replyTarget && !recording && (
        <div className="composer-reply-bar" role="status">
          <span className="composer-reply-icon" aria-hidden="true">
            <Icon name="reply" size={14} />
          </span>
          <span className="composer-reply-copy">
            <span>
              Replying to <strong>@{replyTarget.author}</strong>
            </span>
            <span className="composer-reply-snippet">{replyTarget.snippet}</span>
          </span>
          <button
            type="button"
            className="composer-reply-close"
            onClick={() => setReplyTarget(null)}
            title="Cancel reply"
            aria-label="Cancel reply"
          >
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      {recording ? (
        <div className="composer composer-recording" role="group" aria-label="Voice message recording">
          <button
            type="button"
            className="record-control record-cancel"
            onClick={() => finishRecording(false)}
            title="Discard voice message"
            aria-label="Discard voice message"
          >
            <Icon name="trash" size={17} />
          </button>
          <span className="record-indicator">
            <span className="record-dot" />
            REC
          </span>
          <span className="record-time">{formatDuration(recordSeconds)}</span>
          <span className="record-wave" aria-hidden="true">
            {Array.from({ length: 28 }, (_, index) => (
              <span
                key={index}
                style={{
                  height: `${16 + ((index * 17) % 72)}%`,
                  animationDelay: `${(index % 11) * -0.09}s`,
                }}
              />
            ))}
          </span>
          <span className="record-hint">Voice message</span>
          <button
            type="button"
            className="record-control record-send"
            onClick={() => finishRecording(true)}
            title="Send voice message"
            aria-label="Send voice message"
          >
            <Icon name="send" size={17} />
          </button>
        </div>
      ) : (
        <div className={`composer ${isVoiceChannel && voiceConnected ? 'is-voice-live' : ''}`}>
          <input
            ref={fileRef}
            type="file"
            accept="image/*,video/*,audio/*"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ''
              if (file) void uploadFile(file)
            }}
          />
          <button
            type="button"
            className="composer-add"
            title={
              !canSend
                ? 'You do not have permission to send messages here'
                : !canAttach
                  ? 'You do not have permission to attach files here'
                  : uploading
                    ? 'Uploading…'
                    : 'Upload a file'
            }
            aria-label="Upload a file"
            disabled={uploading || !canAttach || !canSend}
            onClick={() => fileRef.current?.click()}
          >
            <Icon name={uploading ? 'refresh' : 'plus'} size={20} className={uploading ? 'is-spinning' : ''} />
          </button>
          <textarea
            ref={inputRef}
            className="composer-input"
            rows={1}
            value={draft}
            onChange={(e) =>
              updateDraft(e.target.value, e.target.selectionStart ?? e.target.value.length)
            }
            onSelect={(e) => {
              const input = e.currentTarget
              openTriggerMenu(
                detectComposerTrigger(input.value, input.selectionStart ?? 0),
              )
            }}
            onKeyDown={(e) => {
              if (trigger) {
                if (e.key === 'ArrowDown' && triggerItems.length) {
                  e.preventDefault()
                  setTriggerIndex((index) => (index + 1) % triggerItems.length)
                  return
                }
                if (e.key === 'ArrowUp' && triggerItems.length) {
                  e.preventDefault()
                  setTriggerIndex(
                    (index) => (index - 1 + triggerItems.length) % triggerItems.length,
                  )
                  return
                }
                if (e.key === 'Escape') {
                  e.preventDefault()
                  closeTriggerMenu()
                  return
                }
                if ((e.key === 'Enter' || e.key === 'Tab') && triggerItems.length) {
                  e.preventDefault()
                  applyTriggerItem(triggerItems[activeTriggerIndex])
                  return
                }
              }
              if (e.key !== 'Enter' || e.shiftKey) return
              if (chat.enterToSend) {
                e.preventDefault()
                submit()
              }
            }}
            disabled={!canSend}
            aria-autocomplete="list"
            aria-expanded={Boolean(trigger && triggerItems.length > 0)}
            placeholder={
              !canSend
                ? 'You do not have permission to send messages here'
                : isVoiceChannel
                  ? `Message in 🔊 ${channel.label}`
                  : `Message in # ${channel.label}`
            }
            aria-label={
              isVoiceChannel
                ? `Message in voice channel ${channel.label}`
                : `Message in # ${channel.label}`
            }
          />
          <div className="composer-actions">
            <button
              type="button"
              className={`composer-btn ${emojiPanel.open ? 'is-active' : ''}`}
              title={canSend ? 'Emoji' : 'You do not have permission to send messages here'}
              aria-label="Emoji"
              aria-expanded={emojiPanel.open}
              disabled={!canSend}
              onClick={() => toggleComposerPanel('emoji')}
            >
              <Icon name="smile" size={19} />
            </button>
            <button
              type="button"
              className={`composer-btn composer-gif ${gifPanel.open ? 'is-active' : ''}`}
              title={canSend ? 'Send a GIF' : 'You do not have permission to send messages here'}
              aria-label="Send a GIF"
              aria-expanded={gifPanel.open}
              disabled={!canSend}
              onClick={() => toggleComposerPanel('gif')}
            >
              GIF
            </button>
            <button
              type="button"
              className={`composer-btn ${soundPanel.open ? 'is-active' : ''}`}
              title="Soundboard"
              aria-label="Soundboard"
              aria-expanded={soundPanel.open}
              onClick={() => toggleComposerPanel('sound')}
            >
              <Icon name="volume" size={18} />
            </button>
            <button
              type="button"
              className={`composer-btn composer-mic ${
                isVoiceChannel && voiceConnected && !voiceMuted ? 'is-voice-live' : ''
              } ${isVoiceChannel && voiceConnected && voiceMuted ? 'is-muted' : ''} ${
                voiceConnecting || micRequesting ? 'is-connecting' : ''
              }`}
              title={micLabel}
              aria-label={micLabel}
              aria-pressed={isVoiceChannel && voiceConnected ? voiceMuted : undefined}
              aria-busy={voiceConnecting || micRequesting}
              disabled={
                isVoiceChannel
                  ? voiceConnecting || !canConnectVoice
                  : micRequesting || !canSend || !canSendVoiceMessages
              }
              onClick={handleMicButton}
            >
              <Icon
                name={
                  voiceConnecting || micRequesting
                    ? 'refresh'
                    : isVoiceChannel && voiceConnected && voiceMuted
                      ? 'micOff'
                      : 'mic'
                }
                size={19}
              />
            </button>
            {draft.trim() && canSend && (
              <button
                type="button"
                className="composer-send"
                onClick={submit}
                title="Send message"
                aria-label="Send message"
              >
                <Icon name="send" size={17} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
