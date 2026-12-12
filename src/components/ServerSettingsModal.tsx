import {
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
} from 'react'
import { NAME_EFFECT_SPEEDS, NAME_EFFECTS, staticGradientCss } from '../data'
import {
  EMOJI_MAX_BYTES,
  isVideoSrc,
  prepareEmoji,
  prepareMedia,
  prepareSound,
  SOUND_MAX_BYTES,
  SOUND_MAX_SECONDS,
} from '../media'
import { useMediaSrc } from '../mediaStore'
import { useMotionClose } from '../motion'
import { tagGlyphColor } from '../tagStyle'
import {
  addMember,
  addServerCategory,
  addServerChannel,
  assignMemberRoles,
  defaultRoleOf,
  highestRole,
  makeInviteCode,
  makeRoleStyle,
  moveRole,
  moveServerCategory,
  moveServerChannel,
  normalizeTag,
  ownerRoleOf,
  removeRole,
  removeServerCategory,
  removeServerChannel,
  removeServerMember,
  renameServerCategory,
  roleMemberCount,
  SERVER_PERMISSION_OPTIONS,
  transferServerOwnership,
  updateServerChannel,
} from '../servers'
import type {
  ChannelKind,
  Profile,
  RoleMentionAccess,
  Server,
  ServerEmoji,
  ServerGif,
  ServerPermissionKey,
  ServerPermissions,
  ServerRole,
  ServerSound,
} from '../types'
import { Icon, type IconName } from './Icon'
import { ServerIcon } from './ServerIcon'
import { Avatar, BannerVideo, MemberName, NameText } from './ui'

function emojiNameFromFile(filename: string, existing: ServerEmoji[]): string {
  const base =
    filename
      .replace(/\.[^.]+$/, '')
      .toLowerCase()
      .replace(/[^a-z0-9_+-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'emoji'
  const clean = base.length >= 2 ? base : `emoji_${base}`
  let name = clean
  let suffix = 2
  const taken = new Set(existing.map((emoji) => emoji.name))
  while (taken.has(name)) {
    name = `${clean.slice(0, 28)}_${suffix}`
    suffix += 1
  }
  return name
}

type ServerSettingsTab =
  | 'overview'
  | 'tag'
  | 'channels'
  | 'media'
  | 'emoji'
  | 'soundboard'
  | 'roles'
  | 'members'
  | 'invites'
  | 'danger'

type ServerSettingsIcon =
  | 'settings'
  | 'tag'
  | 'hash'
  | 'image'
  | 'smile'
  | 'volume'
  | 'shield'
  | 'users'
  | 'link'
  | 'warning'

const TAB_GROUPS: {
  label: string
  items: { id: ServerSettingsTab; label: string; icon: ServerSettingsIcon }[]
}[] = [
  {
    label: 'SERVER',
    items: [
      { id: 'overview', label: 'Overview', icon: 'settings' },
      { id: 'tag', label: 'Tags', icon: 'tag' },
    ],
  },
  {
    label: 'CONTENT',
    items: [
      { id: 'channels', label: 'Channels', icon: 'hash' },
      { id: 'media', label: 'Images & GIFs', icon: 'image' },
      { id: 'emoji', label: 'Custom emojis', icon: 'smile' },
      { id: 'soundboard', label: 'Soundboard', icon: 'volume' },
    ],
  },
  {
    label: 'ACCESS',
    items: [
      { id: 'roles', label: 'Roles', icon: 'shield' },
      { id: 'invites', label: 'Invites', icon: 'link' },
    ],
  },
  {
    label: 'MODERATION',
    items: [{ id: 'members', label: 'Members', icon: 'users' }],
  },
  {
    label: 'DANGER',
    items: [{ id: 'danger', label: 'Danger zone', icon: 'warning' }],
  },
]

const CHANNEL_KIND_OPTIONS: {
  id: ChannelKind | 'category'
  label: string
  icon: 'hash' | 'volume' | 'fileText' | 'folder'
}[] = [
  { id: 'text', label: 'Text channel', icon: 'hash' },
  { id: 'voice', label: 'Voice channel', icon: 'volume' },
  { id: 'post', label: 'Posts', icon: 'fileText' },
  { id: 'category', label: 'Category', icon: 'folder' },
]

const ROLE_STYLE_OPTIONS = [
  { id: 'solid', label: 'Solid color', hint: 'One clean color' },
  { id: 'history', label: 'History', hint: 'Static two-color blend' },
  { id: 'animated', label: 'Animated', hint: 'Two colors in motion' },
] as const

const ROLE_COLORS = ['#ff5c6c', '#f472b6', '#c084fc', '#7dd3fc', '#34d399', '#fbbf24', '#fb923c', '#94a3b8', '#ffffff']

const PERMISSION_GROUPS: {
  id: string
  title: string
  hint: string
  icon: IconName
  keys: ServerPermissionKey[]
}[] = [
  {
    id: 'server',
    title: 'Server management',
    hint: 'Settings, security and how roles and channels are organised.',
    icon: 'settings',
    keys: ['serverSettings', 'security', 'manageChannels', 'manageRoles', 'assignRoles'],
  },
  {
    id: 'members',
    title: 'Members & safety',
    hint: 'Inviting people and handling rule breakers.',
    icon: 'users',
    keys: ['members', 'kickMembers', 'banMembers', 'timeoutMembers'],
  },
  {
    id: 'chat',
    title: 'Chat & content',
    hint: 'Messaging tools, mentions and content cleanup.',
    icon: 'reply',
    keys: ['bypassSlowmode', 'mentionEveryone', 'webhook', 'delete'],
  },
  {
    id: 'voice',
    title: 'Voice',
    hint: 'Control over voice rooms.',
    icon: 'headphones',
    keys: ['voiceMove'],
  },
]

const PERMISSION_ICONS: Record<ServerPermissionKey, IconName> = {
  serverSettings: 'settings',
  security: 'lock',
  manageChannels: 'hash',
  manageRoles: 'shield',
  assignRoles: 'user',
  members: 'users',
  kickMembers: 'logout',
  banMembers: 'ban',
  timeoutMembers: 'micOff',
  bypassSlowmode: 'refresh',
  mentionEveryone: 'at',
  webhook: 'link',
  voiceMove: 'headphones',
  delete: 'trash',
  administrator: 'shieldCheck',
}

const TAG_SYMBOLS = [
  { id: 'blossom', glyph: '✿', label: 'Blossom' },
  { id: 'controller', glyph: '🎮', label: 'Controller' },
  { id: 'flame', glyph: '🔥', label: 'Flame' },
  { id: 'dihseek', glyph: 'D', label: 'DihSeek' },
  { id: 'heart', glyph: '♥', label: 'Heart' },
  { id: 'skull', glyph: '💀', label: 'Skull' },
  { id: 'shield', glyph: '🛡', label: 'Shield' },
  { id: 'cloud', glyph: '☁', label: 'Cloud' },
]

const RAINBOW_TAG = 'linear-gradient(135deg, #ff5c6c, #fbbf24, #34d399, #38bdf8, #c084fc)'

const TAG_COLORS = [
  { label: 'Blue', value: '#3b82f6' },
  { label: 'Brown', value: '#a16207' },
  { label: 'Yellow', value: '#eab308' },
  { label: 'Gold', value: '#f59e0b' },
  { label: 'Green', value: '#22c55e' },
  { label: 'Lavender', value: '#a78bfa' },
  { label: 'Purple', value: '#8b5cf6' },
  { label: 'Magenta', value: '#ec4899' },
  { label: 'Orange', value: '#f97316' },
  { label: 'Pink', value: '#f472b6' },
  { label: 'Rainbow', value: RAINBOW_TAG },
  { label: 'Red', value: '#ef4444' },
  { label: 'Black', value: '#1f2937' },
  { label: 'Turquoise', value: '#14b8a6' },
  { label: 'Violet', value: '#7c3aed' },
  { label: 'White', value: '#e2e8f0' },
]

function RoleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  )
}

function RoleLabel({
  role,
  className = '',
  animate = true,
}: {
  role: Pick<ServerRole, 'name' | 'color' | 'style'>
  className?: string
  animate?: boolean
}) {
  if (role.style) {
    return (
      <NameText
        name={role.name}
        style={role.style}
        animate={animate && role.style.animate}
        className={`role-name ${className}`}
      />
    )
  }
  return (
    <span className={`role-name ${className}`} style={{ color: role.color }}>
      {role.name}
    </span>
  )
}

function ServerSoundRow({
  sound,
  onRemove,
}: {
  sound: ServerSound
  onRemove: () => void
}) {
  const src = useMediaSrc(sound.src)
  const [playing, setPlaying] = useState(false)
  const audioRef = useRef<HTMLAudioElement>(null)

  return (
    <div className={`server-sound-row ${playing ? 'is-playing' : ''}`}>
      <button
        type="button"
        className="server-sound-play"
        disabled={!src}
        aria-label={playing ? `Pause ${sound.name}` : `Play ${sound.name}`}
        onClick={() => {
          const audio = audioRef.current
          if (!audio) return
          if (playing) audio.pause()
          else void audio.play()
        }}
      >
        {playing ? '❚❚' : '▶'}
      </button>
      <div className="server-sound-copy">
        <strong>{sound.name}</strong>
        <span>
          {sound.duration && sound.duration > 0
            ? `${sound.duration.toFixed(1)}s · local clip`
            : 'Local clip'}
        </span>
      </div>
      <span className="server-sound-wave" aria-hidden="true">
        {[7, 15, 10, 20, 8, 16, 11, 21, 9, 14, 6, 18, 12, 20, 8, 15].map((height, index) => (
          <span key={index} style={{ height }} />
        ))}
      </span>
      <button
        type="button"
        className="server-asset-remove"
        onClick={onRemove}
        title={`Remove ${sound.name}`}
        aria-label={`Remove ${sound.name}`}
      >
        <Icon name="trash" size={14} />
      </button>
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        hidden
      />
    </div>
  )
}

function ServerGifTile({ gif, onRemove }: { gif: ServerGif; onRemove: () => void }) {
  const src = useMediaSrc(gif.src)
  return (
    <div className="server-gif-tile">
      <div className="server-gif-preview">
        {src ? <img src={src} alt={gif.name} loading="lazy" /> : <span>Loading…</span>}
        <button
          type="button"
          className="server-asset-remove"
          onClick={onRemove}
          title={`Remove ${gif.name}`}
          aria-label={`Remove ${gif.name}`}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
      <div className="server-gif-copy">
        <strong>{gif.name}</strong>
        <span>Available in the chat GIF picker</span>
      </div>
    </div>
  )
}

function ServerEmojiTile({
  emoji,
  onRemove,
}: {
  emoji: ServerEmoji
  onRemove: () => void
}) {
  const src = useMediaSrc(emoji.src)
  return (
    <div className="server-emoji-tile">
      <div className="server-emoji-preview">
        {src ? <img src={src} alt={`:${emoji.name}:`} loading="lazy" /> : <span>…</span>}
        <button
          type="button"
          className="server-asset-remove"
          onClick={onRemove}
          title={`Remove :${emoji.name}:`}
          aria-label={`Remove :${emoji.name}:`}
        >
          <Icon name="trash" size={14} />
        </button>
      </div>
      <strong>:{emoji.name}:</strong>
    </div>
  )
}

function SettingsSwitchRow({
  title,
  hint,
  checked,
  onChange,
  disabled = false,
}: {
  title: string
  hint: string
  checked: boolean
  onChange: (value: boolean) => void
  disabled?: boolean
}) {
  return (
    <div className={`settings-row ${disabled ? 'is-disabled' : ''}`}>
      <div className="settings-row-text">
        <strong>{title}</strong>
        <span>{hint}</span>
      </div>
      <div className="settings-row-control">
        <RoleSwitch checked={checked} onChange={onChange} label={title} disabled={disabled} />
      </div>
    </div>
  )
}

function Section({
  title,
  hint,
  children,
  action,
}: {
  title: string
  hint?: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="editor-section">
      <div className="editor-section-head">
        <div>
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

function TagStep({
  step,
  title,
  hint,
  children,
}: {
  step: string
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="tag-step">
      <span className="tag-step-number">{step}</span>
      <div className="tag-step-body">
        <div className="tag-step-head">
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
        {children}
      </div>
    </div>
  )
}

export function ServerSettingsModal({
  server,
  accounts,
  currentUsername,
  onUpdate,
  onClose,
  onDelete,
  onLeave,
  onNotify,
}: {
  server: Server
  accounts: Record<string, Profile>
  currentUsername: string
  onUpdate: (server: Server) => void
  onClose: () => void
  onDelete: (serverId: string) => void
  onLeave: (serverId: string) => void
  onNotify: (text: string) => void
}) {
  const [tab, setTab] = useState<ServerSettingsTab>('overview')
  const [name, setName] = useState(server.name)
  const [tag, setTag] = useState(server.tag)
  const [glyph, setGlyph] = useState(server.glyph)
  const [accent, setAccent] = useState(server.accent)
  const [description, setDescription] = useState(server.description)
  const [tagEnabled, setTagEnabled] = useState(server.profileTag?.enabled ?? true)
  const [tagLabel, setTagLabel] = useState(
    (server.profileTag?.label ?? server.tag).slice(0, 4),
  )
  const [tagGlyph, setTagGlyph] = useState(server.profileTag?.glyph ?? server.glyph)
  const [tagColor, setTagColor] = useState(server.profileTag?.color ?? server.accent)
  const [tagIcon, setTagIcon] = useState(server.profileTag?.icon ?? '')
  const [uploadingTagIcon, setUploadingTagIcon] = useState(false)
  const tagIconInput = useRef<HTMLInputElement>(null)
  const [selectedRoleId, setSelectedRoleId] = useState(server.roles[0]?.id ?? '')
  const [roleDraft, setRoleDraft] = useState<ServerRole | null>(
    server.roles[0] ? { ...server.roles[0] } : null,
  )
  const [addUsername, setAddUsername] = useState('')
  const [transferTo, setTransferTo] = useState('')
  const iconRef = useRef<HTMLInputElement>(null)
  const bannerRef = useRef<HTMLInputElement>(null)
  const soundInput = useRef<HTMLInputElement>(null)
  const gifInput = useRef<HTMLInputElement>(null)
  const emojiInput = useRef<HTMLInputElement>(null)
  const [uploadingIcon, setUploadingIcon] = useState(false)
  const [uploadingBanner, setUploadingBanner] = useState(false)
  const [uploadingSound, setUploadingSound] = useState(false)
  const [uploadingGif, setUploadingGif] = useState(false)
  const [uploadingEmoji, setUploadingEmoji] = useState(false)
  const [channelCreateType, setChannelCreateType] = useState<ChannelKind | 'category'>('text')
  const [channelLabel, setChannelLabel] = useState('')
  const [channelCategoryId, setChannelCategoryId] = useState(server.categories[0]?.id ?? '')
  const [categoryLabel, setCategoryLabel] = useState('')
  const [editingChannel, setEditingChannel] = useState<{
    id: string
    label: string
    kind: ChannelKind
    categoryId: string
  } | null>(null)
  const [editingCategory, setEditingCategory] = useState<{ id: string; label: string } | null>(null)
  const { closing, requestClose } = useMotionClose(onClose)
  const bannerSrc = useMediaSrc(server.banner)
  const tagIconSrc = useMediaSrc(tagIcon)
  const sounds = server.sounds ?? []
  const gifs = server.gifs ?? []
  const emojis = server.emojis ?? []

  const ownerRole = ownerRoleOf(server)
  const defaultRole = defaultRoleOf(server)
  const isOwner = server.ownerUsername === currentUsername
  const localCandidates = useMemo(
    () =>
      Object.keys(accounts)
        .filter((username) => !server.members.some((member) => member.username === username))
        .sort((a, b) => a.localeCompare(b)),
    [accounts, server.members],
  )
  const transferCandidates = useMemo(
    () =>
      server.members
        .filter((member) => member.username !== server.ownerUsername)
        .map((member) => member.username)
        .sort((a, b) => a.localeCompare(b)),
    [server.members, server.ownerUsername],
  )

  const selectedRole = server.roles.find((role) => role.id === selectedRoleId)
  const roleHasChanges = useMemo(() => {
    if (!roleDraft || !selectedRole) return false
    const snapshot = (role: ServerRole) =>
      JSON.stringify({
        name: role.name,
        color: role.color,
        style: role.style ?? null,
        badge: role.badge ?? null,
        hoist: Boolean(role.hoist),
        manage: Boolean(role.manage),
        mentionAccess: role.mentionable ? role.mentionAccess ?? 'everyone' : 'nobody',
        permissions: Object.entries(role.permissions ?? {})
          .filter(([key, value]) => value && key !== 'administrator')
          .map(([key]) => key)
          .sort(),
      })
    return snapshot(roleDraft) !== snapshot(selectedRole)
  }, [roleDraft, selectedRole])
  const activeChannelCategoryId = server.categories.some(
    (category) => category.id === channelCategoryId,
  )
    ? channelCategoryId
    : (server.categories[0]?.id ?? '')
  const channelCount = server.categories.reduce(
    (total, category) => total + category.channels.length,
    0,
  )
  const roleStyleMode: 'solid' | 'history' | 'animated' = roleDraft?.style
    ? roleDraft.style.animate
      ? 'animated'
      : 'history'
    : 'solid'
  const roleGradientFrom = roleDraft?.style?.from ?? roleDraft?.color ?? '#8b5cf6'
  const roleGradientSecondary =
    roleDraft?.style?.via ?? roleDraft?.style?.to ?? '#a78bfa'
  const roleMentionAccessValue: RoleMentionAccess = roleDraft
    ? roleDraft.mentionable
      ? roleDraft.mentionAccess ?? 'everyone'
      : 'nobody'
    : 'everyone'

  const selectRole = (role: ServerRole) => {
    setSelectedRoleId(role.id)
    setRoleDraft({ ...role, permissions: { ...(role.permissions ?? {}) } })
  }

  const setRolePermission = (key: ServerPermissionKey, value: boolean) => {
    if (!roleDraft) return
    setRoleDraft({
      ...roleDraft,
      permissions: { ...(roleDraft.permissions ?? {}), [key]: value },
    })
  }

  const setAllRolePermissions = (value: boolean) => {
    if (!roleDraft) return
    const permissions: ServerPermissions = {}
    for (const option of SERVER_PERMISSION_OPTIONS) permissions[option.key] = value
    setRoleDraft({ ...roleDraft, permissions })
  }

  const uploadIcon = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadingIcon(true)
    try {
      const ref = await prepareMedia(file, 'avatar')
      onUpdate({ ...server, icon: ref })
      onNotify('Server icon updated')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that image.')
    } finally {
      setUploadingIcon(false)
    }
  }

  const uploadTagIcon = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadingTagIcon(true)
    try {
      const ref = await prepareMedia(file, 'avatar')
      setTagIcon(ref)
      onNotify('Tag image ready — save changes to apply it')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that image.')
    } finally {
      setUploadingTagIcon(false)
    }
  }

  const uploadBanner = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setUploadingBanner(true)
    try {
      const ref = await prepareMedia(file, 'banner')
      onUpdate({ ...server, banner: ref })
      onNotify('Server banner updated')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that banner.')
    } finally {
      setUploadingBanner(false)
    }
  }

  const createCategory = () => {
    const label = categoryLabel.trim()
    if (!label) {
      onNotify('Give the category a name.')
      return
    }
    onUpdate(addServerCategory(server, label))
    setCategoryLabel('')
    onNotify(`Category “${label.toUpperCase()}” created`)
  }

  const createChannel = () => {
    if (channelCreateType === 'category') {
      createCategory()
      return
    }
    const label = channelLabel.trim()
    if (!label) {
      onNotify('Give the channel a name.')
      return
    }
    let base = server
    let categoryId = activeChannelCategoryId
    if (!base.categories.length) {
      base = addServerCategory(base, 'GENERAL')
      categoryId = base.categories[base.categories.length - 1]?.id ?? ''
    }
    if (!categoryId) {
      onNotify('Create a category before adding channels.')
      return
    }
    onUpdate(addServerChannel(base, categoryId, label, channelCreateType))
    setChannelLabel('')
    onNotify(`${channelCreateType === 'voice' ? 'Voice' : channelCreateType === 'post' ? 'Post' : 'Text'} channel “${label}” created`)
  }

  const saveEditedChannel = () => {
    if (!editingChannel) return
    if (!editingChannel.label.trim()) {
      onNotify('Give the channel a name.')
      return
    }
    onUpdate(updateServerChannel(server, editingChannel.id, editingChannel))
    setEditingChannel(null)
    onNotify('Channel updated')
  }

  const deleteChannel = (channelId: string, label: string) => {
    if (channelCount <= 1) {
      onNotify('Keep at least one channel in the server.')
      return
    }
    if (!window.confirm(`Delete #${label}? Its local messages will no longer be reachable.`)) return
    onUpdate(removeServerChannel(server, channelId))
    onNotify(`#${label} deleted`)
  }

  const deleteCategory = (categoryId: string, label: string, count: number) => {
    if (server.categories.length <= 1) {
      onNotify('Keep at least one category in the server.')
      return
    }
    if (
      !window.confirm(
        `Delete “${label}”${count > 0 ? ` and its ${count} channel${count === 1 ? '' : 's'}` : ''}?`,
      )
    ) {
      return
    }
    onUpdate(removeServerCategory(server, categoryId))
    onNotify(`Category “${label}” deleted`)
  }

  const saveEditedCategory = () => {
    if (!editingCategory) return
    if (!editingCategory.label.trim()) {
      onNotify('Give the category a name.')
      return
    }
    onUpdate(renameServerCategory(server, editingCategory.id, editingCategory.label))
    setEditingCategory(null)
    onNotify('Category renamed')
  }

  const uploadSound = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (sounds.length >= 15) {
      onNotify('The soundboard is full — remove a sound first.')
      return
    }
    if (file.size > SOUND_MAX_BYTES) {
      onNotify('That sound is too large — keep it under 5 MB.')
      return
    }
    setUploadingSound(true)
    try {
      const prepared = await prepareSound(file)
      const sound: ServerSound = {
        id: `snd-${Date.now().toString(36)}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Sound',
        src: prepared.ref,
        duration: prepared.duration,
        addedAt: new Date().toISOString(),
      }
      onUpdate({ ...server, sounds: [...sounds, sound] })
      onNotify(`“${sound.name}” added to the soundboard`)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that sound.')
    } finally {
      setUploadingSound(false)
    }
  }

  const uploadGif = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (gifs.length >= 5) {
      onNotify('Image & GIF slots are full — remove one first.')
      return
    }
    if (!file.type.startsWith('image/')) {
      onNotify('Choose a PNG, JPEG, WebP or GIF image.')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      onNotify('That image is too large — keep it under 8 MB.')
      return
    }
    setUploadingGif(true)
    try {
      const ref = await prepareMedia(file, 'chat')
      const gif: ServerGif = {
        id: `gif-${Date.now().toString(36)}`,
        name: file.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Image',
        src: ref,
        addedAt: new Date().toISOString(),
      }
      onUpdate({ ...server, gifs: [...gifs, gif] })
      onNotify(`“${gif.name}” added to Images & GIFs`)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that image.')
    } finally {
      setUploadingGif(false)
    }
  }

  const uploadEmoji = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (emojis.length >= 20) {
      onNotify('Emoji slots are full — remove one first.')
      return
    }
    if (!file.type.startsWith('image/')) {
      onNotify('Choose a PNG, GIF, WebP or APNG image.')
      return
    }
    if (file.size > EMOJI_MAX_BYTES) {
      onNotify('That emoji is too large — keep it under 512 KB.')
      return
    }
    setUploadingEmoji(true)
    try {
      const src = await prepareEmoji(file)
      const emoji: ServerEmoji = {
        id: `emoji-${Date.now().toString(36)}`,
        name: emojiNameFromFile(file.name, emojis),
        src,
        addedAt: new Date().toISOString(),
      }
      onUpdate({ ...server, emojis: [...emojis, emoji] })
      onNotify(`:${emoji.name}: added to this server`)
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that emoji.')
    } finally {
      setUploadingEmoji(false)
    }
  }

  const saveOverview = () => {
    if (name.trim().length < 2) {
      onNotify('Server names need at least 2 characters.')
      return
    }
    const cleanTag = normalizeTag(tag)
    if (cleanTag.length < 2) {
      onNotify('Add a server tag with at least 2 letters or numbers.')
      return
    }
    onUpdate({
      ...server,
      name: name.trim(),
      tag: cleanTag,
      glyph: glyph.trim() || '✦',
      accent,
      description: description.trim(),
    })
    onNotify('Server settings saved')
  }

  const saveTag = () => {
    const label = normalizeTag(tagLabel).slice(0, 4)
    if (!label) {
      onNotify('Add a tag abbreviation with up to 4 letters or numbers.')
      return
    }
    onUpdate({
      ...server,
      profileTag: {
        enabled: tagEnabled,
        label,
        glyph: tagGlyph || server.glyph,
        color: tagColor || server.accent,
        icon: tagIcon,
      },
    })
    setTagLabel(label)
    onNotify(`Server tag “${label}” saved`)
  }

  const createRole = () => {
    const id = `${server.id}-role-${Date.now().toString(36)}`
    const role: ServerRole = {
      id,
      name: 'NEW ROLE',
      color: '#ffffff',
      style: null,
      badge: null,
      hoist: false,
      mentionable: true,
      mentionAccess: 'everyone',
      permissions: {},
      manage: false,
    }
    const index = Math.max(1, server.roles.findIndex((item) => item.default))
    const roles = [...server.roles]
    roles.splice(index, 0, role)
    onUpdate({ ...server, roles })
    setSelectedRoleId(id)
    setRoleDraft({ ...role })
    onNotify('Role created — name it and save.')
  }

  const saveRole = () => {
    if (!roleDraft) return
    const nameValue = roleDraft.name.trim()
    if (nameValue.length < 1) {
      onNotify('Give the role a name.')
      return
    }
    const nextRole: ServerRole = {
      ...roleDraft,
      name: nameValue.slice(0, 24),
      color: roleDraft.color,
      style: roleDraft.style ? { ...roleDraft.style } : null,
      permissions: { ...(roleDraft.permissions ?? {}) },
      mentionable: (roleDraft.mentionAccess ?? (roleDraft.mentionable ? 'everyone' : 'nobody')) !== 'nobody',
      mentionAccess:
        roleDraft.mentionAccess ?? (roleDraft.mentionable ? 'everyone' : 'nobody'),
    }
    onUpdate({
      ...server,
      roles: server.roles.map((role) => (role.id === nextRole.id ? nextRole : role)),
    })
    setRoleDraft({ ...nextRole })
    onNotify(`Role “${nextRole.name}” saved`)
  }

  const deleteRole = () => {
    if (!roleDraft) return
    if (roleDraft.owner || roleDraft.default) {
      onNotify('The owner and default roles are required.')
      return
    }
    if (!window.confirm(`Delete the “${roleDraft.name}” role?`)) return
    const next = removeRole(server, roleDraft.id)
    onUpdate(next)
    const fallback = next.roles[0]
    setSelectedRoleId(fallback?.id ?? '')
    setRoleDraft(fallback ? { ...fallback } : null)
    onNotify(`Role “${roleDraft.name}” deleted`)
  }

  const reorderRole = (direction: -1 | 1) => {
    if (!roleDraft) return
    const next = moveRole(server, roleDraft.id, direction)
    if (next === server) return
    onUpdate(next)
    const updated = next.roles.find((role) => role.id === roleDraft.id)
    if (updated) setRoleDraft({ ...updated })
  }

  const applyRoleStyle = (mode: 'solid' | 'history' | 'animated') => {
    if (!roleDraft) return
    if (mode === 'solid') {
      setRoleDraft({ ...roleDraft, style: null })
      return
    }
    const from = roleDraft.style?.from ?? roleDraft.color
    const secondary = roleDraft.style?.via ?? roleDraft.style?.to ?? '#a78bfa'
    setRoleDraft({
      ...roleDraft,
      color: from,
      style: {
        from,
        via: secondary,
        to: secondary,
        animate: mode === 'animated',
        effect: roleDraft.style?.effect ?? 'slide',
        speed: roleDraft.style?.speed ?? 'normal',
        font: roleDraft.style?.font ?? 'default',
      },
    })
  }

  const addLocalMember = () => {
    if (!addUsername) return
    onUpdate(addMember(server, addUsername))
    onNotify(`@${addUsername} added to ${server.name}`)
    setAddUsername('')
  }

  const kickMember = (username: string, label: string) => {
    if (username === server.ownerUsername) {
      onNotify('The server owner cannot be removed.')
      return
    }
    if (!window.confirm(`Remove ${label} from ${server.name}?`)) return
    onUpdate(removeServerMember(server, username))
    onNotify(`${label} removed from the server`)
  }

  const copyInvite = () => {
    const link = `https://dihseek.app/invite/${server.inviteCode}`
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(link).then(
        () => onNotify('Invite link copied'),
        () => onNotify(link),
      )
    } else {
      onNotify(link)
    }
  }

  const overviewTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Server settings</h2>
          <p className="settings-subtitle">
            {server.builtin
              ? 'The official DihSeek community. Changes apply to every local account that joins.'
              : 'Only accounts on this device can see or join this server.'}
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="check" size={12} /> Local server
        </span>
      </div>

      <div className="server-overview-hero">
        <button
          type="button"
          className="server-overview-icon"
          onClick={() => iconRef.current?.click()}
          title="Upload a server icon"
          aria-label="Upload a server icon"
        >
          <ServerIcon server={{ ...server, icon: server.icon, name, glyph, accent }} size={72} />
          <span className="server-overview-icon-overlay">
            <Icon name={uploadingIcon ? 'refresh' : 'image'} size={18} />
          </span>
        </button>
        <input
          ref={iconRef}
          type="file"
          accept="image/*"
          className="server-hidden-file"
          onChange={(event) => void uploadIcon(event)}
        />
        <div className="server-overview-copy">
          <strong>{name || 'Untitled server'}</strong>
          <span>
            {server.members.length} member{server.members.length === 1 ? '' : 's'} ·{' '}
            {normalizeTag(tag) || 'TAG'} · created {server.createdAt}
          </span>
          {server.icon && (
            <button type="button" className="text-btn" onClick={() => onUpdate({ ...server, icon: '' })}>
              Remove custom icon
            </button>
          )}
        </div>
      </div>

      {!server.builtin && (
        <Section
          title="Server banner"
          hint="New servers start without a banner. Upload your own image, GIF or short video."
        >
          <div className="server-banner-editor">
            <div className={`server-banner-editor-preview ${server.banner ? 'has-media' : 'is-empty'}`}>
              {server.banner ? (
                isVideoSrc(server.banner) ? (
                  <BannerVideo src={server.banner} />
                ) : (
                  bannerSrc && <img src={bannerSrc} alt="" />
                )
              ) : (
                <span>No banner yet</span>
              )}
            </div>
            <div className="server-banner-editor-actions">
              <input
                ref={bannerRef}
                type="file"
                accept="image/*,video/*"
                className="server-hidden-file"
                onChange={(event) => void uploadBanner(event)}
              />
              <button
                type="button"
                className="pill-btn pill-primary"
                disabled={uploadingBanner}
                onClick={() => bannerRef.current?.click()}
              >
                <Icon name={uploadingBanner ? 'refresh' : 'upload'} size={15} />
                {uploadingBanner ? 'Uploading…' : server.banner ? 'Replace banner' : 'Choose banner'}
              </button>
              {server.banner && (
                <button
                  type="button"
                  className="pill-btn"
                  onClick={() => {
                    onUpdate({ ...server, banner: '' })
                    onNotify('Server banner removed')
                  }}
                >
                  Remove banner
                </button>
              )}
              <span className="save-hint">
                Images, GIFs or short video · stored locally on this device.
              </span>
            </div>
          </div>
        </Section>
      )}

      <Section title="Identity" hint="The name, tag and colors members see everywhere.">
        <div className="field-grid">
          <label className="field">
            <span className="field-label">SERVER NAME</span>
            <input
              className="text-input"
              value={name}
              maxLength={40}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field">
            <span className="field-label">SERVER TAG</span>
            <input
              className="text-input text-input-tag"
              value={tag}
              maxLength={8}
              onChange={(event) => setTag(normalizeTag(event.target.value))}
            />
          </label>
        </div>
        <div className="field-grid">
          <label className="field">
            <span className="field-label">GLYPH</span>
            <input
              className="text-input"
              value={glyph}
              maxLength={2}
              onChange={(event) => setGlyph(event.target.value.slice(0, 2))}
            />
          </label>
          <div className="field">
            <span className="field-label">ACCENT</span>
            <div className="server-accent-row">
              {ROLE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`server-accent-dot ${accent === color ? 'is-selected' : ''}`}
                  style={{ background: color }}
                  onClick={() => setAccent(color)}
                  aria-label={`Use accent ${color}`}
                />
              ))}
              <label className="server-accent-custom" title="Custom accent color">
                <input type="color" value={accent} onChange={(event) => setAccent(event.target.value)} />
              </label>
            </div>
          </div>
        </div>
        <label className="field">
          <span className="field-label">
            DESCRIPTION <span className="char-count">{description.length}/240</span>
          </span>
          <textarea
            className="text-input text-area"
            value={description}
            maxLength={240}
            rows={3}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What is this server for?"
          />
        </label>
      </Section>

      <div className="settings-footer-row">
        <button type="button" className="pill-btn pill-primary" onClick={saveOverview}>
          <Icon name="check" size={16} /> Save changes
        </button>
        <span className="save-hint">Changes are stored on this device only.</span>
      </div>
    </>
  )

  const tagBadgePreview = (extraClass = '') => (
    <span className={`server-tag-badge tag-preview-badge ${extraClass}`}>
      {tagIconSrc ? (
        <img src={tagIconSrc} alt="" className="server-tag-icon tag-preview-icon" />
      ) : (
        <span
          className="server-tag-glyph"
          style={{ background: tagColor, color: tagGlyphColor(tagColor) }}
        >
          {tagGlyph || '✦'}
        </span>
      )}
      <span className="server-tag-label">{tagLabel || 'TAG'}</span>
    </span>
  )

  const tagTab = (
    <>
      <div className="settings-title-row">
        <div>
          <span className="tag-eyebrow">YOUR SERVER. YOUR SIGN.</span>
          <h2>Server tag</h2>
          <p className="settings-subtitle">
            A small symbol for your community. Members can choose whether to display it next to
            their name.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="tag" size={12} /> {tagEnabled ? 'Visible' : 'Hidden'}
        </span>
      </div>

      <div className={`tag-preview-stage ${tagEnabled ? '' : 'is-off'}`}>
        <div className="tag-preview-card">
          <span className="tag-preview-label">PROFILE PREVIEW</span>
          <div className="tag-preview-profile">
            <span className="tag-preview-avatar">
              {(currentUsername || 'D').slice(0, 1).toUpperCase()}
            </span>
            <span className="tag-preview-identity">
              <strong>
                Your name {tagBadgePreview()}
              </strong>
              <span>@{currentUsername} · DihSeek member</span>
            </span>
            <span className="profile-tag-pill">dihseek.app</span>
          </div>
          <div className="tag-preview-message">
            <span className="tag-preview-message-avatar">
              {(currentUsername || 'D').slice(0, 1).toUpperCase()}
            </span>
            <span className="tag-preview-message-body">
              <span className="tag-preview-message-head">
                <strong>Your name</strong>
                {tagBadgePreview('tag-preview-badge-sm')}
                <span>Today at 4:20 PM</span>
              </span>
              <span className="tag-preview-message-text">
                Hey! This is how my server tag looks in chat.
              </span>
            </span>
          </div>
        </div>
        <div className="tag-preview-side">
          <span className="tag-preview-label">BADGE SIZES</span>
          <div className="tag-preview-sizes">
            {tagBadgePreview('is-small')}
            {tagBadgePreview()}
            {tagBadgePreview('is-large')}
          </div>
          <span className="tag-preview-hint">Crisp at every size, from chat to profiles.</span>
        </div>
      </div>

      <TagStep step="01" title="Your symbol" hint="Choose one of the eight categories.">
        <div className="tag-symbol-grid">
          {TAG_SYMBOLS.map((symbol) => (
            <button
              key={symbol.id}
              type="button"
              className={`tag-symbol-card ${
                !tagIcon && tagGlyph === symbol.glyph ? 'is-selected' : ''
              }`}
              onClick={() => {
                setTagGlyph(symbol.glyph)
                setTagIcon('')
              }}
              aria-pressed={!tagIcon && tagGlyph === symbol.glyph}
            >
              <span
                className="tag-symbol-art"
                style={{ background: tagColor, color: tagGlyphColor(tagColor) }}
              >
                {symbol.glyph}
              </span>
              <span className="tag-symbol-preview">
                {symbol.glyph} {tagLabel || 'TAG'}
              </span>
              <span className="tag-symbol-label">{symbol.label}</span>
            </button>
          ))}
        </div>

        <div className="tag-image-row">
          <button
            type="button"
            className="tag-image-picker"
            onClick={() => tagIconInput.current?.click()}
            disabled={uploadingTagIcon}
          >
            {tagIconSrc ? (
              <img src={tagIconSrc} alt="" className="tag-image-thumb" />
            ) : (
              <span className="tag-image-placeholder">
                <Icon name="upload" size={16} />
              </span>
            )}
            <span>
              <strong>{uploadingTagIcon ? 'Reading image…' : 'Upload a logo instead'}</strong>
              <span>Square PNG, JPG, GIF or WebP. Shown at badge size.</span>
            </span>
          </button>
          {tagIcon && (
            <button
              type="button"
              className="tag-image-clear"
              onClick={() => setTagIcon('')}
              title="Remove uploaded tag image"
            >
              <Icon name="close" size={13} /> Remove
            </button>
          )}
          <input
            ref={tagIconInput}
            type="file"
            accept="image/*"
            hidden
            onChange={uploadTagIcon}
          />
        </div>
      </TagStep>

      <TagStep
        step="02"
        title="Your color"
        hint={`All available variants of ${tagLabel || 'your server tag'}.`}
      >
        <div className="tag-color-grid">
          {TAG_COLORS.map((color) => (
            <button
              key={color.label}
              type="button"
              className={`tag-color-card ${tagColor === color.value ? 'is-selected' : ''}`}
              onClick={() => setTagColor(color.value)}
              aria-pressed={tagColor === color.value}
            >
              <span className="tag-color-art">
                <span
                  className="tag-color-glyph"
                  style={{ background: color.value, color: tagGlyphColor(color.value) }}
                >
                  {tagGlyph || '✦'}
                </span>
                <span className="tag-color-code">{tagLabel || 'TAG'}</span>
              </span>
              <span className="tag-color-label">{color.label}</span>
            </button>
          ))}
        </div>
      </TagStep>

      <TagStep
        step="03"
        title="Your abbreviation"
        hint="Up to four letters or numbers."
      >
        <div className="tag-abbr-row">
          <input
            className="text-input text-input-tag tag-abbr-input"
            value={tagLabel}
            maxLength={4}
            placeholder="TAG"
            aria-label="Tag abbreviation"
            onChange={(event) => setTagLabel(normalizeTag(event.target.value).slice(0, 4))}
          />
          <span className="char-count">{tagLabel.length}/4</span>
        </div>
      </TagStep>

      <div className="role-options">
        <SettingsSwitchRow
          title="Show this tag on member profiles"
          hint="Members who choose this tag wear it next to their display name."
          checked={tagEnabled}
          onChange={setTagEnabled}
        />
      </div>

      <div className="settings-footer-row">
        <button type="button" className="pill-btn pill-primary" onClick={saveTag}>
          <Icon name="check" size={16} /> Save changes
        </button>
        <span className="save-hint">Members can hide the tag from their own profile.</span>
      </div>
    </>
  )

  const channelsTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Channels</h2>
          <p className="settings-subtitle">
            Create categories, add text, voice or post channels, and shape the sidebar everyone sees.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="hash" size={12} /> {channelCount} channels
        </span>
      </div>

      <Section
        title="New entry"
        hint="Pick what you want to add, name it, then choose where it lives."
      >
        <div className="channel-type-row">
          {CHANNEL_KIND_OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              className={`channel-type-pill ${channelCreateType === option.id ? 'is-selected' : ''}`}
              onClick={() => setChannelCreateType(option.id)}
              aria-pressed={channelCreateType === option.id}
            >
              <Icon name={option.icon} size={15} />
              {option.label}
            </button>
          ))}
        </div>

        {channelCreateType === 'category' ? (
          <div className="channel-create-row">
            <input
              className="text-input"
              value={categoryLabel}
              maxLength={32}
              placeholder="Category name…"
              aria-label="Category name"
              onChange={(event) => setCategoryLabel(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  createCategory()
                }
              }}
            />
            <button
              type="button"
              className="pill-btn pill-primary"
              disabled={!categoryLabel.trim()}
              onClick={createCategory}
            >
              <Icon name="plus" size={15} /> Create category
            </button>
          </div>
        ) : (
          <>
            <div className="channel-create-row">
              <input
                className="text-input"
                value={channelLabel}
                maxLength={32}
                placeholder="Channel name…"
                aria-label="Channel name"
                onChange={(event) => setChannelLabel(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    createChannel()
                  }
                }}
              />
              <button
                type="button"
                className="pill-btn pill-primary"
                disabled={!channelLabel.trim()}
                onClick={createChannel}
              >
                <Icon name="plus" size={15} /> Create
              </button>
            </div>
            <label className="field channel-category-picker">
              <span className="field-label">CATEGORY</span>
              <select
                className="server-select"
                value={activeChannelCategoryId}
                aria-label="Channel category"
                onChange={(event) => setChannelCategoryId(event.target.value)}
              >
                {server.categories.length === 0 && (
                  <option value="">GENERAL — created automatically</option>
                )}
                {server.categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.label}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
      </Section>

      <Section title="Structure" hint="Move categories and channels up or down to set their order.">
        {server.categories.length === 0 ? (
          <div className="server-asset-empty">
            <Icon name="folder" size={18} />
            No categories yet. Create one above to start building the sidebar.
          </div>
        ) : (
          <div className="channel-category-list">
            {server.categories.map((category, categoryIndex) => (
              <div className="channel-category-card" key={category.id}>
                <div className="channel-category-head">
                  <div className="channel-category-title">
                    {editingCategory?.id === category.id ? (
                      <>
                        <input
                          className="text-input channel-inline-input"
                          value={editingCategory.label}
                          maxLength={32}
                          autoFocus
                          onChange={(event) =>
                            setEditingCategory({ ...editingCategory, label: event.target.value })
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Enter') saveEditedCategory()
                            if (event.key === 'Escape') setEditingCategory(null)
                          }}
                        />
                        <button
                          type="button"
                          className="icon-btn channel-save-btn"
                          onClick={saveEditedCategory}
                          title="Save category"
                          aria-label="Save category"
                        >
                          <Icon name="check" size={14} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setEditingCategory(null)}
                          title="Cancel"
                          aria-label="Cancel category edit"
                        >
                          <Icon name="close" size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="channel-drag-handle" aria-hidden="true">
                          ⋮⋮
                        </span>
                        <strong>{category.label}</strong>
                        <span className="channel-category-count">
                          {category.channels.length}
                        </span>
                      </>
                    )}
                  </div>
                  <div className="channel-row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={categoryIndex === 0}
                      onClick={() => onUpdate(moveServerCategory(server, category.id, -1))}
                      title="Move category up"
                      aria-label="Move category up"
                    >
                      <Icon name="chevronDown" size={14} className="role-arrow-up" />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      disabled={categoryIndex === server.categories.length - 1}
                      onClick={() => onUpdate(moveServerCategory(server, category.id, 1))}
                      title="Move category down"
                      aria-label="Move category down"
                    >
                      <Icon name="chevronDown" size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() =>
                        setEditingCategory({ id: category.id, label: category.label })
                      }
                      title="Rename category"
                      aria-label="Rename category"
                    >
                      <Icon name="edit" size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn channel-delete-btn"
                      onClick={() =>
                        deleteCategory(category.id, category.label, category.channels.length)
                      }
                      title="Delete category"
                      aria-label="Delete category"
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  </div>
                </div>

                <div className="channel-manage-list">
                  {category.channels.map((channel, channelIndex) => {
                    const kind = channel.kind ?? 'text'
                    const isEditing = editingChannel?.id === channel.id
                    return (
                      <div
                        className={`channel-manage-row ${isEditing ? 'is-editing' : ''}`}
                        key={channel.id}
                      >
                        {isEditing && editingChannel ? (
                          <div className="channel-edit-fields">
                            <input
                              className="text-input channel-inline-input"
                              value={editingChannel.label}
                              maxLength={32}
                              autoFocus
                              onChange={(event) =>
                                setEditingChannel({
                                  ...editingChannel,
                                  label: event.target.value,
                                })
                              }
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') saveEditedChannel()
                                if (event.key === 'Escape') setEditingChannel(null)
                              }}
                            />
                            <select
                              className="server-select channel-edit-select"
                              value={editingChannel.kind}
                              aria-label="Channel type"
                              onChange={(event) =>
                                setEditingChannel({
                                  ...editingChannel,
                                  kind: event.target.value as ChannelKind,
                                })
                              }
                            >
                              <option value="text">Text</option>
                              <option value="voice">Voice</option>
                              <option value="post">Posts</option>
                            </select>
                            <select
                              className="server-select channel-edit-select"
                              value={editingChannel.categoryId}
                              aria-label="Channel category"
                              onChange={(event) =>
                                setEditingChannel({
                                  ...editingChannel,
                                  categoryId: event.target.value,
                                })
                              }
                            >
                              {server.categories.map((item) => (
                                <option key={item.id} value={item.id}>
                                  {item.label}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="icon-btn channel-save-btn"
                              onClick={saveEditedChannel}
                              title="Save channel"
                              aria-label="Save channel"
                            >
                              <Icon name="check" size={14} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => setEditingChannel(null)}
                              title="Cancel"
                              aria-label="Cancel channel edit"
                            >
                              <Icon name="close" size={14} />
                            </button>
                          </div>
                        ) : (
                          <>
                            <span className={`channel-kind-badge is-${kind}`}>
                              <Icon
                                name={
                                  kind === 'voice'
                                    ? 'volume'
                                    : kind === 'post'
                                      ? 'fileText'
                                      : 'hash'
                                }
                                size={14}
                              />
                            </span>
                            <span className="channel-manage-name">{channel.label}</span>
                            <span className="channel-manage-kind">
                              {kind === 'voice' ? 'Voice' : kind === 'post' ? 'Posts' : 'Text'}
                            </span>
                            <div className="channel-row-actions">
                              <button
                                type="button"
                                className="icon-btn"
                                disabled={channelIndex === 0}
                                onClick={() =>
                                  onUpdate(
                                    moveServerChannel(server, category.id, channel.id, -1),
                                  )
                                }
                                title="Move channel up"
                                aria-label="Move channel up"
                              >
                                <Icon name="chevronDown" size={13} className="role-arrow-up" />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                disabled={channelIndex === category.channels.length - 1}
                                onClick={() =>
                                  onUpdate(
                                    moveServerChannel(server, category.id, channel.id, 1),
                                  )
                                }
                                title="Move channel down"
                                aria-label="Move channel down"
                              >
                                <Icon name="chevronDown" size={13} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn"
                                onClick={() =>
                                  setEditingChannel({
                                    id: channel.id,
                                    label: channel.label,
                                    kind,
                                    categoryId: category.id,
                                  })
                                }
                                title="Rename or move channel"
                                aria-label="Edit channel"
                              >
                                <Icon name="edit" size={13} />
                              </button>
                              <button
                                type="button"
                                className="icon-btn channel-delete-btn"
                                onClick={() => deleteChannel(channel.id, channel.label)}
                                title="Delete channel"
                                aria-label="Delete channel"
                              >
                                <Icon name="trash" size={13} />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    )
                  })}
                  {category.channels.length === 0 && (
                    <span className="channel-empty-note">No channels in this category yet.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
    </>
  )

  const mediaTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Images & GIFs</h2>
          <p className="settings-subtitle">
            Save a small set of images and GIFs that members can send from the chat GIF picker.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="image" size={12} /> {gifs.length}/5
        </span>
      </div>

      <Section
        title="Upload image or GIF"
        hint="Up to 5 images & GIFs, 8 MB each. Stored locally on this device."
      >
        <input
          ref={gifInput}
          type="file"
          accept="image/*"
          className="server-hidden-file"
          onChange={(event) => void uploadGif(event)}
        />
        <div className="server-asset-upload-row">
          <button
            type="button"
            className="pill-btn pill-primary"
            disabled={uploadingGif || gifs.length >= 5}
            onClick={() => gifInput.current?.click()}
          >
            <Icon name={uploadingGif ? 'refresh' : 'image'} size={15} />
            {uploadingGif ? 'Uploading…' : 'Choose image or GIF'}
          </button>
          <span className="save-hint">{gifs.length}/5 · max. 8 MB</span>
        </div>
      </Section>

      {gifs.length > 0 ? (
        <div className="server-gif-grid">
          {gifs.map((gif) => (
            <ServerGifTile
              key={gif.id}
              gif={gif}
              onRemove={() => {
                onUpdate({ ...server, gifs: gifs.filter((item) => item.id !== gif.id) })
                onNotify(`“${gif.name}” removed`)
              }}
            />
          ))}
        </div>
      ) : (
        <div className="server-asset-empty">
          <Icon name="image" size={18} />
          No server images or GIFs uploaded yet
        </div>
      )}

      <div className="server-inline-note">
        Members can send these in chat using the <b>GIF</b> button.
      </div>
    </>
  )

  const emojiTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Custom emojis</h2>
          <p className="settings-subtitle">
            Upload reaction emojis that everyone in this server can use from the reaction picker.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="smile" size={12} /> {emojis.length}/20
        </span>
      </div>

      <Section
        title="Upload emoji"
        hint="PNG, GIF, WebP or APNG · 512 KB max. Stored locally on this device."
      >
        <input
          ref={emojiInput}
          type="file"
          accept="image/*"
          className="server-hidden-file"
          onChange={(event) => void uploadEmoji(event)}
        />
        <div className="server-asset-upload-row">
          <button
            type="button"
            className="pill-btn pill-primary"
            disabled={uploadingEmoji || emojis.length >= 20}
            onClick={() => emojiInput.current?.click()}
          >
            <Icon name={uploadingEmoji ? 'refresh' : 'smile'} size={15} />
            {uploadingEmoji ? 'Uploading…' : 'Choose emoji image'}
          </button>
          <span className="save-hint">{emojis.length}/20 · max. 512 KB</span>
        </div>
      </Section>

      {emojis.length > 0 ? (
        <div className="server-emoji-grid">
          {emojis.map((emoji) => (
            <ServerEmojiTile
              key={emoji.id}
              emoji={emoji}
              onRemove={() => {
                onUpdate({
                  ...server,
                  emojis: emojis.filter((item) => item.id !== emoji.id),
                })
                onNotify(`:${emoji.name}: removed`)
              }}
            />
          ))}
        </div>
      ) : (
        <div className="server-asset-empty">
          <Icon name="smile" size={18} />
          No custom emojis uploaded yet
        </div>
      )}

      <div className="server-inline-note">
        Members can pick these next to any reaction. Type <b>:name:</b> in the reaction search to
        find one quickly.
      </div>
    </>
  )

  const soundboardTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Soundboard</h2>
          <p className="settings-subtitle">
            Keep short local clips ready for the server. Preview them here before using them.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="volume" size={12} /> {sounds.length}/15
        </span>
      </div>

      <Section
        title="Upload sound"
        hint={`Up to 15 sounds · ${SOUND_MAX_SECONDS}s clips · 5 MB. Stored locally on this device.`}
      >
        <input
          ref={soundInput}
          type="file"
          accept="audio/*"
          className="server-hidden-file"
          onChange={(event) => void uploadSound(event)}
        />
        <div className="server-asset-upload-row">
          <button
            type="button"
            className="pill-btn pill-primary"
            disabled={uploadingSound || sounds.length >= 15}
            onClick={() => soundInput.current?.click()}
          >
            <Icon name={uploadingSound ? 'refresh' : 'volume'} size={15} />
            {uploadingSound ? 'Uploading…' : 'Choose a sound'}
          </button>
          <span className="save-hint">
            {sounds.length}/15 · max. {SOUND_MAX_SECONDS}s · 5 MB
          </span>
        </div>
      </Section>

      {sounds.length > 0 ? (
        <div className="server-sound-list">
          {sounds.map((sound) => (
            <ServerSoundRow
              key={sound.id}
              sound={sound}
              onRemove={() => {
                onUpdate({ ...server, sounds: sounds.filter((item) => item.id !== sound.id) })
                onNotify(`“${sound.name}” removed`)
              }}
            />
          ))}
        </div>
      ) : (
        <div className="server-asset-empty">
          <Icon name="volume" size={18} />
          No soundboard sounds uploaded yet
        </div>
      )}

      <div className="server-inline-note">
        Soundboard clips play locally. Nothing is uploaded to a network.
      </div>
    </>
  )

  const rolesTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Roles</h2>
          <p className="settings-subtitle">
            Build the hierarchy. Role names can animate with a gradient, and hoisted roles create
            their own member-list section.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="shield" size={12} /> {server.roles.length} roles
        </span>
      </div>

      <div className="role-layout">
        <div className="role-panel">
          <div className="role-panel-head">
            <span>ROLE HIERARCHY</span>
            <span>{server.roles.length}</span>
          </div>
          <div className="role-list">
            {server.roles.map((role) => (
              <button
                key={role.id}
                type="button"
                className={`role-list-item ${selectedRoleId === role.id ? 'is-active' : ''}`}
                onClick={() => selectRole(role)}
              >
                <span
                  className="role-swatch"
                  style={{ background: role.style?.from ?? role.color }}
                />
                <span className="role-list-copy">
                  <RoleLabel role={role} animate={false} />
                  <span className="role-list-meta">
                    {roleMemberCount(server, role.id)} member
                    {roleMemberCount(server, role.id) === 1 ? '' : 's'}
                    {role.owner ? ' · Owner' : ''}
                    {role.default ? ' · Default' : ''}
                  </span>
                </span>
                {role.style && <span className="role-animated-dot" title="Animated role name" />}
              </button>
            ))}
          </div>
          <button type="button" className="role-create-btn" onClick={createRole}>
            <Icon name="plus" size={15} /> Create role
          </button>
        </div>

        {roleDraft ? (
          <div className="role-editor">
            <div className="role-editor-head">
              <div>
                <div className="role-editor-kicker">
                  <span className="profile-label">EDITING ROLE</span>
                </div>
                <div className="role-editor-title">
                  <RoleLabel role={roleDraft} animate={false} />
                </div>
              </div>
            </div>

            <div className="role-preview">
              <span className="profile-label">PREVIEW</span>
              <div className="role-preview-name">
                {roleDraft.style ? (
                  <NameText
                    name={roleDraft.name || 'ROLE NAME'}
                    style={roleDraft.style}
                    animate={roleDraft.style.animate}
                  />
                ) : (
                  <span style={{ color: roleDraft.color }}>{roleDraft.name || 'ROLE NAME'}</span>
                )}
              </div>
              <span className="role-preview-member">
                <span
                  className="role-dot"
                  style={{ background: roleDraft.style?.from ?? roleDraft.color }}
                />
                {roleDraft.name || 'ROLE'} · member list
              </span>
            </div>

            <label className="field">
              <span className="field-label">ROLE NAME</span>
              <input
                className="text-input"
                value={roleDraft.name}
                maxLength={24}
                onChange={(event) =>
                  setRoleDraft({ ...roleDraft, name: event.target.value })
                }
              />
            </label>

            <div className="field">
              <span className="field-label">ROLE STYLE</span>
              <div className="role-style-cards">
                {ROLE_STYLE_OPTIONS.map((option) => (
                  <button
                    key={option.id}
                    type="button"
                    className={`role-style-card ${roleStyleMode === option.id ? 'is-selected' : ''}`}
                    onClick={() => applyRoleStyle(option.id)}
                    aria-pressed={roleStyleMode === option.id}
                  >
                    <span
                      className={`role-style-swatch is-${option.id}`}
                      style={
                        option.id === 'solid'
                          ? { background: roleDraft.color }
                          : {
                              backgroundImage: `linear-gradient(90deg, ${roleGradientFrom}, ${roleGradientSecondary}, ${roleGradientFrom})`,
                            }
                      }
                    >
                      Aa
                    </span>
                    <strong>{option.label}</strong>
                    <span className="role-style-card-hint">{option.hint}</span>
                  </button>
                ))}
              </div>
              <p className="role-style-note">
                Members wear this style only inside this server. With no style, their name uses
                the role color, or white.
              </p>
            </div>

            {roleStyleMode === 'solid' ? (
              <div className="field">
                <span className="field-label">ROLE COLOR</span>
                <div className="role-color-row">
                  {ROLE_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      className={`role-color-dot ${roleDraft.color === color ? 'is-selected' : ''}`}
                      style={{ background: color }}
                      onClick={() => setRoleDraft({ ...roleDraft, color })}
                      aria-label={`Use role color ${color}`}
                    />
                  ))}
                  <label className="role-color-custom">
                    <input
                      type="color"
                      value={roleDraft.color}
                      onChange={(event) => setRoleDraft({ ...roleDraft, color: event.target.value })}
                    />
                  </label>
                  <span className="color-hex">{roleDraft.color.toUpperCase()}</span>
                </div>
              </div>
            ) : (
              <div className="role-gradient-box">
                <div className="color-row">
                  <label className="color-field">
                    <span className="field-label">FIRST COLOR</span>
                    <span className="color-input-wrap">
                      <input
                        type="color"
                        value={roleGradientFrom}
                        onChange={(event) => {
                          const from = event.target.value
                          setRoleDraft({
                            ...roleDraft,
                            color: from,
                            style: roleDraft.style ? { ...roleDraft.style, from } : null,
                          })
                        }}
                      />
                      <span className="color-hex">{roleGradientFrom.toUpperCase()}</span>
                    </span>
                  </label>
                  <label className="color-field">
                    <span className="field-label">SECOND COLOR</span>
                    <span className="color-input-wrap">
                      <input
                        type="color"
                        value={roleGradientSecondary}
                        onChange={(event) => {
                          const secondary = event.target.value
                          setRoleDraft({
                            ...roleDraft,
                            style: roleDraft.style
                              ? { ...roleDraft.style, via: secondary, to: secondary }
                              : null,
                          })
                        }}
                      />
                      <span className="color-hex">{roleGradientSecondary.toUpperCase()}</span>
                    </span>
                  </label>
                </div>

                {roleStyleMode === 'animated' && (
                  <>
                    <div className="effect-row">
                      {NAME_EFFECTS.map((effect) => (
                        <button
                          key={effect.id}
                          type="button"
                          className={`effect-choice ${roleDraft.style?.effect === effect.id ? 'is-selected' : ''}`}
                          onClick={() =>
                            setRoleDraft({
                              ...roleDraft,
                              style: roleDraft.style
                                ? { ...roleDraft.style, effect: effect.id }
                                : null,
                            })
                          }
                        >
                          <span className={`effect-dot effect-${effect.id}`} />
                          <span>
                            <strong>{effect.label}</strong>
                            <span>{effect.hint}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                    <div className="field name-speed-field">
                      <span className="field-label">ANIMATION SPEED</span>
                      <div className="effect-row">
                        {NAME_EFFECT_SPEEDS.map((speed) => (
                          <button
                            key={speed.id}
                            type="button"
                            className={`effect-choice ${(roleDraft.style?.speed ?? 'normal') === speed.id ? 'is-selected' : ''}`}
                            onClick={() =>
                              setRoleDraft({
                                ...roleDraft,
                                style: roleDraft.style
                                  ? { ...roleDraft.style, speed: speed.id }
                                  : null,
                              })
                            }
                          >
                            <span className={`speed-dot speed-dot-${speed.id}`} />
                            <span>
                              <strong>{speed.label}</strong>
                              <span>{speed.hint}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <div className="settings-row">
                  <div className="settings-row-text">
                    <strong>{roleStyleMode === 'animated' ? 'Animated name' : 'Static name'}</strong>
                    <span>
                      {roleStyleMode === 'animated'
                        ? 'Both colors sweep across the role name.'
                        : 'Both colors blend into a fixed gradient.'}
                    </span>
                  </div>
                  <div className="settings-row-control">
                    <span
                      className={`role-style-inline-preview ${roleStyleMode === 'animated' ? 'is-animated' : ''}`}
                      style={{
                        color: roleGradientFrom,
                        animationDuration:
                          roleStyleMode === 'animated'
                            ? roleDraft.style?.speed === 'slow'
                              ? '14s'
                              : roleDraft.style?.speed === 'fast'
                                ? '4s'
                                : '7s'
                            : undefined,
                        backgroundImage: roleDraft.style
                          ? roleStyleMode === 'animated'
                            ? `linear-gradient(90deg, ${roleDraft.style.from}, ${roleDraft.style.via}, ${roleDraft.style.to}, ${roleDraft.style.from})`
                            : staticGradientCss(roleDraft.style)
                          : undefined,
                      }}
                    >
                      {roleDraft.name || 'ROLE'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="role-options">
              <div className="role-options-head">
                <h3>Role badge</h3>
                <p>
                  Show a badge on profiles for members with this role. It only appears after you
                  create it here.
                </p>
              </div>
              <SettingsSwitchRow
                title={
                  roleDraft.badge?.enabled
                    ? `Show the ${roleDraft.badge.label || normalizeTag(roleDraft.name) || 'ROLE'} badge`
                    : 'Show a role badge on profiles'
                }
                hint="Appears next to the display name on every profile for members with this role."
                checked={Boolean(roleDraft.badge?.enabled)}
                onChange={(value) =>
                  setRoleDraft({
                    ...roleDraft,
                    badge: value
                      ? {
                          enabled: true,
                          label:
                            roleDraft.badge?.label ||
                            normalizeTag(roleDraft.name).slice(0, 8) ||
                            'ROLE',
                          icon: roleDraft.badge?.icon ?? '',
                        }
                      : null,
                  })
                }
              />
              {roleDraft.badge?.enabled && (
                <>
                  <div className="field-grid">
                    <label className="field">
                      <span className="field-label">
                        BADGE LABEL{' '}
                        <span className="char-count">
                          {normalizeTag(roleDraft.badge.label).length}/8
                        </span>
                      </span>
                      <input
                        className="text-input text-input-tag"
                        value={roleDraft.badge.label}
                        maxLength={8}
                        placeholder="ROLE"
                        onChange={(event) =>
                          setRoleDraft({
                            ...roleDraft,
                            badge: roleDraft.badge
                              ? { ...roleDraft.badge, label: normalizeTag(event.target.value) }
                              : null,
                          })
                        }
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">BADGE ICON</span>
                      <input
                        className="text-input"
                        value={roleDraft.badge.icon ?? ''}
                        maxLength={2}
                        placeholder="♛"
                        onChange={(event) =>
                          setRoleDraft({
                            ...roleDraft,
                            badge: roleDraft.badge
                              ? { ...roleDraft.badge, icon: event.target.value.slice(0, 2) }
                              : null,
                          })
                        }
                      />
                    </label>
                  </div>
                  <div className="server-badge-preview">
                    <span className="server-badge-preview-label">PROFILE PREVIEW</span>
                    <span className="server-tag-badge">
                      <span
                        className="server-tag-glyph"
                        style={{ background: roleDraft.color }}
                      >
                        {roleDraft.badge.icon ||
                          normalizeTag(roleDraft.badge.label || roleDraft.name).charAt(0) ||
                          '•'}
                      </span>
                      <span>
                        {normalizeTag(roleDraft.badge.label) || normalizeTag(roleDraft.name) || 'ROLE'}
                      </span>
                    </span>
                  </div>
                </>
              )}
            </div>

            <div className="role-options">
              <SettingsSwitchRow
                title="Display role members separately"
                hint="Hoisted roles get their own section at the top of the member list."
                checked={roleDraft.hoist}
                onChange={(value) => setRoleDraft({ ...roleDraft, hoist: value })}
              />
              <div className="role-mention-setting">
                <div className="settings-row">
                  <div className="settings-row-text">
                    <strong>Role mentions</strong>
                    <span>
                      Control who can tag <code>@{roleDraft.name.trim().replace(/\s+/g, '-').toLowerCase()}</code> in chat.
                    </span>
                  </div>
                  <div className="settings-row-control role-mention-control">
                    <select
                      className="server-select"
                      value={roleMentionAccessValue}
                      aria-label="Who can mention this role"
                      onChange={(event) => {
                        const value = event.target.value as RoleMentionAccess
                        setRoleDraft({
                          ...roleDraft,
                          mentionAccess: value,
                          mentionable: value !== 'nobody',
                        })
                      }}
                    >
                      <option value="everyone">Everyone</option>
                      <option value="managers">Managers only</option>
                      <option value="nobody">Nobody</option>
                    </select>
                  </div>
                </div>
                <div className="role-mention-preview">
                  <span className="role-mention-preview-label">PREVIEW</span>
                  <span
                    className={`role-mention-chip ${
                      roleMentionAccessValue === 'nobody' ? 'is-off' : ''
                    }`}
                    style={{
                      color: roleDraft.color,
                      borderColor: `${roleDraft.color}4d`,
                      background: `${roleDraft.color}1c`,
                    }}
                  >
                    @{roleDraft.name.trim().replace(/\s+/g, '-').toLowerCase() || 'role'}
                  </span>
                  <span className="role-mention-preview-hint">
                    {roleMentionAccessValue === 'everyone'
                      ? 'Any member can tag this role.'
                      : roleMentionAccessValue === 'managers'
                        ? 'Only owners and managers can tag this role.'
                        : 'This role cannot be tagged in chat.'}
                  </span>
                </div>
              </div>
              <SettingsSwitchRow
                title="Administrator"
                hint="Members with this role can manage server settings, roles and members."
                checked={Boolean(roleDraft.manage)}
                onChange={(value) =>
                  setRoleDraft({
                    ...roleDraft,
                    manage: value,
                    permissions: {
                      ...(roleDraft.permissions ?? {}),
                      administrator: value,
                    },
                  })
                }
              />
            </div>

            <div className="role-permissions">
              <div className="role-permissions-head">
                <div>
                  <h3>Permissions</h3>
                  <p>Select a card to allow or block it. Changes apply when you save the role.</p>
                </div>
                <div className="role-permissions-head-right">
                  <button
                    type="button"
                    className="role-permission-bulk"
                    onClick={() => setAllRolePermissions(true)}
                    disabled={Boolean(roleDraft.manage)}
                  >
                    Allow all
                  </button>
                  <button
                    type="button"
                    className="role-permission-bulk"
                    onClick={() => setAllRolePermissions(false)}
                    disabled={Boolean(roleDraft.manage)}
                  >
                    Clear all
                  </button>
                  <span className="role-permissions-count">
                    {SERVER_PERMISSION_OPTIONS.filter(
                      (option) => roleDraft.manage || roleDraft.permissions?.[option.key],
                    ).length}
                    /{SERVER_PERMISSION_OPTIONS.length}
                  </span>
                </div>
              </div>
              {roleDraft.manage && (
                <p className="role-permissions-note">
                  Administrator is on — every permission below is granted automatically.
                </p>
              )}
              <div className="role-permission-groups">
                {PERMISSION_GROUPS.map((group) => {
                  const options = SERVER_PERMISSION_OPTIONS.filter((option) =>
                    group.keys.includes(option.key),
                  )
                  const locked = Boolean(roleDraft.manage)
                  const enabledCount = options.filter(
                    (option) => locked || roleDraft.permissions?.[option.key],
                  ).length
                  return (
                    <section className="permission-group" key={group.id}>
                      <div className="permission-group-head">
                        <span className="permission-group-icon">
                          <Icon name={group.icon} size={15} />
                        </span>
                        <div className="permission-group-copy">
                          <strong>{group.title}</strong>
                          <span>{group.hint}</span>
                        </div>
                        <span
                          className={`permission-group-count ${
                            enabledCount === options.length ? 'is-full' : ''
                          }`}
                        >
                          {enabledCount}/{options.length}
                        </span>
                      </div>
                      <div className="permission-grid">
                        {options.map((option) => {
                          const checked = Boolean(
                            locked || roleDraft.permissions?.[option.key],
                          )
                          return (
                            <button
                              key={option.key}
                              type="button"
                              role="switch"
                              aria-checked={checked}
                              aria-label={option.label}
                              disabled={locked}
                              className={`permission-card ${checked ? 'is-on' : ''} ${
                                locked ? 'is-locked' : ''
                              }`}
                              onClick={() => setRolePermission(option.key, !checked)}
                            >
                              <span className="permission-card-icon">
                                <Icon name={PERMISSION_ICONS[option.key]} size={15} />
                              </span>
                              <span className="permission-card-copy">
                                <strong>{option.label}</strong>
                                <span>{option.hint}</span>
                              </span>
                              <span className="permission-card-state">
                                {checked ? 'On' : 'Off'}
                              </span>
                              <span className="permission-card-toggle" aria-hidden="true">
                                <span className="permission-card-knob" />
                              </span>
                            </button>
                          )
                        })}
                      </div>
                    </section>
                  )
                })}
              </div>
            </div>
          </div>
        ) : (
          <div className="role-editor role-editor-empty">Select a role to edit it.</div>
        )}
      </div>
    </>
  )

  const membersTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Members</h2>
          <p className="settings-subtitle">
            Only real local accounts appear here. Assign roles, add an account or remove someone
            from the server.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="users" size={12} /> {server.members.length} joined
        </span>
      </div>

      <Section
        title="Add a member"
        hint="The account must already exist on this device. No bots or fake members are added."
      >
        <div className="server-add-member-row">
          <select
            className="server-select"
            value={addUsername}
            onChange={(event) => setAddUsername(event.target.value)}
            aria-label="Choose a local account"
          >
            <option value="">Choose a local account…</option>
            {localCandidates.map((username) => (
              <option key={username} value={username}>
                @{username} — {accounts[username]?.displayName ?? username}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="pill-btn pill-primary"
            disabled={!addUsername}
            onClick={addLocalMember}
          >
            <Icon name="plus" size={16} /> Add member
          </button>
        </div>
        {localCandidates.length === 0 && (
          <div className="server-inline-note">
            Every local account is already in this server. Create another account from Settings →
            Accounts to test multi-user roles.
          </div>
        )}
      </Section>

      <Section title="Server members" hint="Click a role chip to assign or remove it.">
        <div className="server-member-list">
          {server.members.map((member) => {
            const account = accounts[member.username]
            const isServerOwner = member.username === server.ownerUsername
            const label = account?.displayName ?? member.username
            const memberRole = highestRole(server, member)
            const memberIsPremium = Boolean(
              account?.premium ||
                account?.username === 'founder' ||
                account?.userId === '000000000000000001',
            )
            return (
              <div className="server-member-row" key={member.username}>
                <Avatar
                  name={label}
                  src={account?.avatar}
                  size={36}
                  status={member.username === currentUsername ? account?.status : 'offline'}
                  showStatus
                  isSelf={member.username === currentUsername}
                  frame={account?.avatarFrame}
                />
                <div className="server-member-main">
                  <div className="server-member-name">
                    {account ? (
                      <MemberName
                        member={{
                          name: label,
                          nameStyle: account.nameStyle,
                          premium: memberIsPremium,
                          roleStyle: memberRole?.style,
                          roleColor: memberRole?.color ?? '#ffffff',
                          nameScope: 'server',
                        }}
                      />
                    ) : (
                      <span>{label}</span>
                    )}
                    <span className="server-member-handle">@{member.username}</span>
                    {isServerOwner && (
                      <span className="server-owner-pill">
                        <Icon name="crown" size={11} /> Owner
                      </span>
                    )}
                  </div>
                  <div className="server-member-roles">
                    {server.roles.map((role) => {
                      const activeRole = member.roleIds.includes(role.id)
                      const locked = Boolean(
                        (role.owner && !isServerOwner) ||
                          (role.owner && isServerOwner) ||
                          (role.default && member.roleIds.length === 1 && activeRole),
                      )
                      return (
                        <button
                          key={role.id}
                          type="button"
                          className={`server-member-role-chip ${activeRole ? 'is-on' : ''}`}
                          disabled={locked}
                          title={
                            role.owner && !isServerOwner
                              ? 'Only the server owner can hold this role'
                              : role.owner
                                ? 'The owner role is locked'
                                : activeRole
                                  ? `Remove ${role.name}`
                                  : `Assign ${role.name}`
                          }
                          onClick={() => {
                            const nextIds = activeRole
                              ? member.roleIds.filter((id) => id !== role.id)
                              : [...member.roleIds, role.id]
                            onUpdate(assignMemberRoles(server, member.username, nextIds))
                          }}
                        >
                          {activeRole ? (
                            <RoleLabel role={role} animate={false} />
                          ) : (
                            <span className="server-member-role-off">{role.name}</span>
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
                {!isServerOwner && (
                  <button
                    type="button"
                    className="icon-btn server-member-kick"
                    onClick={() => kickMember(member.username, label)}
                    title={`Remove ${label} from the server`}
                    aria-label={`Remove ${label} from the server`}
                  >
                    <Icon name="logout" size={15} />
                  </button>
                )}
              </div>
            )
          })}
        </div>
      </Section>
    </>
  )

  const invitesTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Invites</h2>
          <p className="settings-subtitle">
            Share this code with another local DihSeek account. Invites never leave this device.
          </p>
        </div>
        <span className="autosave-pill">
          <Icon name="link" size={12} /> Local invite
        </span>
      </div>
      <div className="server-invite-card">
        <span className="server-invite-label">INVITE LINK</span>
        <div className="server-invite-row">
          <input
            className="text-input"
            readOnly
            value={`https://dihseek.app/invite/${server.inviteCode}`}
            onFocus={(event) => event.target.select()}
            aria-label="Server invite link"
          />
          <button type="button" className="pill-btn pill-primary" onClick={copyInvite}>
            <Icon name="copy" size={15} /> Copy
          </button>
        </div>
        <div className="server-invite-code-row">
          <span>CODE</span>
          <strong>{server.inviteCode}</strong>
          <button
            type="button"
            className="text-btn"
            onClick={() => {
              onUpdate({ ...server, inviteCode: makeInviteCode() })
              onNotify('Invite code regenerated — the old code no longer works')
            }}
          >
            Regenerate
          </button>
        </div>
      </div>
      <div className="server-inline-note">
        To join, switch to another local account, open <b>Join server</b> and paste this code.
        {server.members.length <= 1
          ? ' You are the only member right now.'
          : ` ${server.members.length} members have joined.`}
      </div>
    </>
  )

  const dangerTab = (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Danger zone</h2>
          <p className="settings-subtitle">Leaving or deleting a server removes its access immediately.</p>
        </div>
      </div>
      {isOwner && transferCandidates.length > 0 && (
        <div className="server-danger-card server-transfer-card">
          <div>
            <h3>Transfer ownership</h3>
            <p>
              Make another member the only founder. They receive the FOUNDER role and full owner
              controls; the role is removed from every other account.
            </p>
          </div>
          <div className="server-transfer-controls">
            <select
              className="server-select"
              value={transferTo}
              onChange={(event) => setTransferTo(event.target.value)}
              aria-label="Choose the next server owner"
            >
              <option value="">Choose a member…</option>
              {transferCandidates.map((username) => (
                <option key={username} value={username}>
                  @{username} — {accounts[username]?.displayName ?? username}
                </option>
              ))}
            </select>
            <button
              type="button"
              className="pill-btn pill-danger"
              disabled={!transferTo}
              onClick={() => {
                if (!transferTo) return
                if (
                  window.confirm(
                    `Make @${transferTo} the only founder of ${server.name}? You will lose owner controls.`,
                  )
                ) {
                  onUpdate(transferServerOwnership(server, transferTo))
                  onNotify(`@${transferTo} is now the only founder`)
                }
              }}
            >
              <Icon name="shield" size={16} /> Transfer
            </button>
          </div>
        </div>
      )}
      <div className="server-danger-card">
        <div>
          <h3>{isOwner ? 'Delete this server' : 'Leave this server'}</h3>
          <p>
            {server.builtin
              ? 'The official DihSeek server cannot be deleted or left. It is the home server on this device.'
              : isOwner
                ? 'This deletes the server, its roles, invites and local messages for every account on this device.'
                : 'You will lose access to this server and its channels until someone invites you again.'}
          </p>
        </div>
        {!server.builtin && isOwner && (
          <button
            type="button"
            className="pill-btn pill-danger"
            onClick={() => {
              if (
                window.confirm(
                  `Delete ${server.name}? Roles, invites and messages for this server will be removed.`,
                )
              ) {
                onDelete(server.id)
              }
            }}
          >
            <Icon name="trash" size={16} /> Delete server
          </button>
        )}
        {!server.builtin && !isOwner && (
          <button
            type="button"
            className="pill-btn pill-danger"
            onClick={() => {
              if (window.confirm(`Leave ${server.name}?`)) onLeave(server.id)
            }}
          >
            <Icon name="logout" size={16} /> Leave server
          </button>
        )}
      </div>
      <div className="server-inline-note">
        Server owner: <b>{server.ownerUsername || 'Unclaimed'}</b>. The FOUNDER role always belongs
        to the owner and can only move through an ownership transfer.
      </div>
    </>
  )

  const content: Record<ServerSettingsTab, ReactNode> = {
    overview: overviewTab,
    tag: tagTab,
    channels: channelsTab,
    media: mediaTab,
    emoji: emojiTab,
    soundboard: soundboardTab,
    roles: rolesTab,
    members: membersTab,
    invites: invitesTab,
    danger: dangerTab,
  }

  return (
    <div
      className={`modal-overlay settings-overlay server-settings-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={`${server.name} settings`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="settings-modal server-settings-modal">
        <aside className="settings-nav server-settings-nav">
          <div className="server-settings-nav-head">
            <ServerIcon server={server} size={44} />
            <div>
              <strong>{server.name}</strong>
              <span>{server.tag}</span>
            </div>
          </div>
          <div className="settings-nav-scroll">
            {TAB_GROUPS.map((group) => (
              <div key={group.label}>
                <div className="settings-nav-label">{group.label}</div>
                {group.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`settings-nav-item ${tab === item.id ? 'is-active' : ''} ${item.id === 'danger' ? 'is-danger' : ''}`}
                    onClick={() => setTab(item.id)}
                  >
                    <Icon name={item.icon} size={17} />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            ))}
            <div className="settings-nav-label">QUICK STATS</div>
            <div className="server-nav-stats">
              <span>
                <b>{server.members.length}</b> members
              </span>
              <span>
                <b>{server.roles.length}</b> roles
              </span>
              <span>
                <b>{server.categories.reduce((total, category) => total + category.channels.length, 0)}</b>{' '}
                channels
              </span>
            </div>
          </div>
          <div className="settings-nav-foot">Owner · {server.ownerUsername || 'Unclaimed'}</div>
        </aside>

        <div className="settings-main">
          <button
            type="button"
            className="settings-close"
            onClick={requestClose}
            aria-label="Close server settings"
          >
            <Icon name="close" size={16} />
            <span>ESC</span>
          </button>
          <div className="settings-scroll">{content[tab]}</div>
          {tab === 'roles' && roleDraft && (
            <div className="settings-role-dock" key={roleDraft.id}>
              <div className="settings-role-dock-status">
                {roleHasChanges ? (
                  <span className="role-unsaved-pill">Unsaved</span>
                ) : (
                  <span className="role-dock-saved">
                    <Icon name="check" size={12} />
                    Saved
                  </span>
                )}
                <span className="role-dock-hint">
                  {roleDraft.owner
                    ? 'The owner role is locked to the server owner.'
                    : roleDraft.default
                      ? 'The default role is required for new members.'
                      : 'Changes apply to every member with this role once saved.'}
                </span>
              </div>
              <div className="settings-role-dock-actions">
                <div className="role-editor-tools">
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => reorderRole(-1)}
                    disabled={Boolean(roleDraft.owner) || server.roles[0]?.id === roleDraft.id}
                    title="Move role up"
                    aria-label="Move role up"
                  >
                    <Icon name="chevronDown" size={16} className="role-arrow-up" />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => reorderRole(1)}
                    disabled={
                      Boolean(roleDraft.default) ||
                      server.roles[server.roles.length - 1]?.id === roleDraft.id
                    }
                    title="Move role down"
                    aria-label="Move role down"
                  >
                    <Icon name="chevronDown" size={16} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn role-delete-btn"
                    onClick={deleteRole}
                    disabled={Boolean(roleDraft.owner || roleDraft.default)}
                    title="Delete role"
                    aria-label="Delete role"
                  >
                    <Icon name="trash" size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  className={`role-save-btn ${roleHasChanges ? 'is-dirty' : ''}`}
                  onClick={saveRole}
                >
                  <Icon name="check" size={16} />
                  Save role
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
