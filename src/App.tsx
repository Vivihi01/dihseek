import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import {
  ALL_CHANNELS,
  APP_VERSION,
  CURRENT_USER_ID,
  CUSTOM_FONT_FAMILY,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  INITIAL_MESSAGES,
  LOCAL_ACCOUNT_LIMIT_PLUS,
  ROLE_COLORS,
  glowColorHex,
  localAccountLimit,
} from './data'
import type {
  ActivityStats,
  AppSettings,
  Channel,
  ChatMessage,
  DmConversationSummary,
  KeybindAction,
  Member,
  MemberServerRole,
  Profile,
  Server,
  SignInResult,
  ViewId,
  VoiceParticipant,
} from './types'
import { TitleBar, TopBar } from './components/TopBar'
import { ServerRail } from './components/ServerRail'
import { ChannelSidebar } from './components/ChannelSidebar'
import { ChannelSettingsModal } from './components/ChannelSettingsModal'
import { Icon } from './components/Icon'
import { ChatView } from './components/ChatView'
import type { ReactionPick } from './components/ReactionPicker'
import { MemberList } from './components/MemberList'
import { ProfileCard } from './components/ProfileCard'
import { SettingsModal, type SettingsTab } from './components/SettingsModal'
import { ServerMenu } from './components/ServerMenu'
import { ServerHubModal, type ServerHubTab } from './components/ServerHubModal'
import { ServerSettingsModal } from './components/ServerSettingsModal'
import { RewardsModal, type RewardsTab } from './components/RewardsModal'
import { LoginScreen } from './components/LoginScreen'
import { UpdateNotice } from './components/UpdateNotice'
import { VoiceSession } from './voice'
import { FriendsView, TeammatesView } from './components/Views'
import { Wallpaper } from './components/Wallpaper'
import { Snowfall } from './components/Snowfall'
import { DirectMessageModal } from './components/DirectMessageModal'
import { Avatar } from './components/ui'
import { INITIAL_REWARDS, type RewardsState } from './rewards'
import {
  DAILY_GEM_TRANSFER_LIMIT,
  INITIAL_GEMS,
  STARTING_GEMS,
  gemAccountKey,
  gemBalance,
  gemDayKey,
  gemsSentToday,
  normalizeGemAmount,
  type GemsState,
} from './gems'
import { resolveFrameId } from './frameAssets'
import { usePersistentState } from './storage'
import { hashPassword } from './security'
import {
  UPDATE_DISMISSED_KEY,
  compareVersions,
  fetchLatestGitHubRelease,
  fetchUpdateRelease,
  type DesktopUpdateState,
  type UpdateRelease,
} from './updates'
import {
  BUILTIN_SERVER_ID,
  DEFAULT_SERVERS,
  assignMemberRoles,
  canManageServer,
  channelPermission,
  createServer,
  ensureBuiltinMembership,
  firstChannel,
  findChannel,
  highestRole,
  isServerManager,
  joinServerByCode,
  leaveServer,
  memberOf,
  removeLegacyGeneratedRoles,
  removeUserFromServers,
  serverChannelList,
  serverRolesFor,
  serverTagsFor,
  visibleServers,
  visibleServerTags,
  type CreateServerInput,
} from './servers'
import {
  acceptFriendRequest,
  cancelFriendRequest,
  followCounts,
  followUser,
  isFollowing,
  purgeAccount,
  removeFriend,
  sendFriendRequest,
  socialEntry,
  unblockUser,
  unfollowUser,
  type SocialStore,
} from './social'
import { clearMediaStore } from './mediaStore'
import { messageMentionsViewer, reactionHasOtherUsers } from './notifications'

/* ------------------------------------------------------------------ utils */

function hexToRgbTriplet(hex: string): string {
  const fallback = '94, 207, 255'
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (!match) return fallback
  return `${parseInt(match[1], 16)}, ${parseInt(match[2], 16)}, ${parseInt(match[3], 16)}`
}

/**
 * Build a dark surface palette from one custom color. The hue survives, while
 * lightness is clamped to values that keep the app's light text readable.
 */
function customBackgroundPalette(hex: string): Record<string, string> | null {
  const match = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex.trim())
  if (!match) return null
  const red = parseInt(match[1], 16) / 255
  const green = parseInt(match[2], 16) / 255
  const blue = parseInt(match[3], 16) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  const lightness = (max + min) / 2
  let hue = 0
  if (delta > 0) {
    if (max === red) hue = ((green - blue) / delta) % 6
    else if (max === green) hue = (blue - red) / delta + 2
    else hue = (red - green) / delta + 4
    hue *= 60
    if (hue < 0) hue += 360
  }
  const saturation =
    delta === 0 ? 0 : Math.min((delta / (1 - Math.abs(2 * lightness - 1))) * 72, 48)

  const surface = (target: number) => {
    const s = saturation / 100
    const l = target / 100
    const chroma = (1 - Math.abs(2 * l - 1)) * s
    const x = chroma * (1 - Math.abs(((hue / 60) % 2) - 1))
    const m = l - chroma / 2
    const [r, g, b] =
      hue < 60
        ? [chroma, x, 0]
        : hue < 120
          ? [x, chroma, 0]
          : hue < 180
            ? [0, chroma, x]
            : hue < 240
              ? [0, x, chroma]
              : hue < 300
                ? [x, 0, chroma]
                : [chroma, 0, x]
    const toHex = (value: number) =>
      Math.round((value + m) * 255)
        .toString(16)
        .padStart(2, '0')
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`
  }

  return {
    '--custom-bg-0': surface(13),
    '--custom-bg-1': surface(17),
    '--custom-bg-2': surface(21),
    '--custom-bg-3': surface(26),
    '--custom-bg-rgb': hexToRgbTriplet(hex),
  }
}

function todayKey(): string {
  const date = new Date()
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

function emptyActivity(): ActivityStats {
  return { date: todayKey(), messages: 0, channels: [], minutes: 0 }
}

function matchesBinding(event: KeyboardEvent, binding: string): boolean {
  const parts = binding
    .split('+')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean)
  const key = parts.pop()
  if (!key) return false
  const ctrl = parts.includes('ctrl') || parts.includes('control')
  const shift = parts.includes('shift')
  const alt = parts.includes('alt')
  const meta = parts.includes('meta')
  if (event.ctrlKey !== ctrl) return false
  if (event.shiftKey !== shift) return false
  if (event.altKey !== alt) return false
  if (event.metaKey !== meta) return false
  const pressed = event.key.toLowerCase()
  if (key === 'space') return pressed === ' '
  if (key === 'esc') return event.key === 'Escape'
  return pressed === key
}

function makeUserId(): string {
  const now = Date.now().toString()
  let random = ''
  try {
    const bytes = crypto.getRandomValues(new Uint32Array(3))
    random = Array.from(bytes, (value) => value.toString().padStart(10, '0')).join('')
  } catch {
    random = `${Math.floor(Math.random() * 1e12)}`.padStart(12, '0')
  }
  return `${now.slice(-6)}${random}`.slice(0, 18).padEnd(18, '0')
}

function userIdFor(profile: Profile, username: string): string {
  if (profile.userId) return profile.userId
  return username === 'founder' ? '000000000000000001' : makeUserId()
}

function dmThreadKey(userIdA: string, userIdB: string): string {
  return `dm--${[userIdA, userIdB].sort().join('--')}`
}

function normalizeProfile(profile: Profile, displayName: string, username: string): Profile {
  const customBadgeLabel = profile.customBadge?.label ?? 'DIHSEEK+'
  return {
    ...DEFAULT_PROFILE,
    ...profile,
    displayName,
    username,
    userId: userIdFor(profile, username),
    avatarFrame: resolveFrameId(profile.avatarFrame),
    profileBackdrop: { ...DEFAULT_PROFILE.profileBackdrop, ...profile.profileBackdrop },
    nameStyle: { ...DEFAULT_PROFILE.nameStyle, ...profile.nameStyle },
    customFontName: profile.customFontName ?? '',
    customFontData: profile.customFontData ?? '',
    connections: profile.connections ?? {},
    twoFactorCode: profile.twoFactorCode ?? '',
    games: profile.games ?? [],
    tag: profile.tag ?? '',
    badges: profile.badges ?? [],
    /* Older builds only stored equipped badges; keep those permanently unlocked. */
    grantedBadges: profile.grantedBadges ?? profile.badges ?? [],
    customBadge: {
      enabled: Boolean(profile.customBadge?.enabled),
      /* The old default badge label used the retired Premium brand. */
      label: customBadgeLabel === 'PREMIUM' ? 'DIHSEEK+' : customBadgeLabel,
      glyph: profile.customBadge?.glyph ?? '✦',
      color: profile.customBadge?.color ?? '#f5c451',
      logo: profile.customBadge?.logo ?? '',
      description:
        profile.customBadge?.description ??
        DEFAULT_PROFILE.customBadge?.description ??
        'A custom badge made by this DihSeek+ member.',
    },
    premium: Boolean(profile.premium),
    banned: Boolean(profile.banned || profile.restriction === 'ban'),
    restriction:
      profile.restriction ?? (profile.banned ? 'ban' : 'none'),
    restrictionReason:
      profile.restrictionReason ?? (profile.banned ? profile.banReason ?? '' : ''),
    restrictedAt:
      profile.restrictedAt ?? (profile.banned ? profile.bannedAt ?? '' : ''),
  }
}

function premiumAccount(profile: Profile, servers: Record<string, Server>): boolean {
  return (
    Boolean(profile.premium) ||
    profile.username === 'founder' ||
    profile.userId === '000000000000000001' ||
    servers[BUILTIN_SERVER_ID]?.ownerUsername === profile.username
  )
}

function developerAccount(profile: Profile, servers: Record<string, Server>): boolean {
  return (
    profile.username === 'founder' ||
    profile.userId === '000000000000000001' ||
    servers[BUILTIN_SERVER_ID]?.ownerUsername === profile.username
  )
}

function accountToMember(
  profile: Profile,
  servers: Record<string, Server>,
): Member {
  const serverRoles = serverRolesFor(servers, profile.username)
  const primary = serverRoles[0]?.role
  return {
    id: memberIdFor(profile.username),
    userId: profile.userId,
    name: profile.displayName,
    username: profile.username,
    role: primary?.name ?? 'MEMBER',
    // Outside a server the name falls back to white. Role colours and role
    // name styles are scoped to the server they belong to.
    roleColor: '#ffffff',
    roleId: primary?.id,
    roleStyle: null,
    nameScope: 'global',
    roles: serverRoles.map((entry) => entry.role),
    serverRoles,
    serverTags: visibleServerTags(
      serverTagsFor(servers, profile.username),
      profile.serverTag,
    ),
    badges: profile.badges ?? [],
    customBadge: profile.customBadge,
    premium: premiumAccount(profile, servers),
    status: 'offline',
    about: profile.about,
    hue: 210,
    avatar: profile.avatar,
    avatarFrame: profile.avatarFrame,
    banner: profile.banner,
    bannerPreset: profile.bannerPreset,
    profileBackdrop: profile.profileBackdrop,
    nameStyle: profile.nameStyle,
    memberSince: profile.memberSince,
    games: profile.games,
  }
}

function memberIdFor(username: string): string {
  return username === 'founder' ? CURRENT_USER_ID : `account:${username}`
}

/* Messages written by older builds can use any of these author ids. */
function isOwnMessage(message: ChatMessage, profile: Profile): boolean {
  return (
    message.authorId === memberIdFor(profile.username) ||
    message.authorId === `account:${profile.username}` ||
    (Boolean(profile.userId) && message.authorId === profile.userId)
  )
}

const DEFAULT_CHANNEL =
  ALL_CHANNELS.find((channel) => channel.id === 'general-chat') ?? ALL_CHANNELS[0]

type VoiceRoom = {
  serverId: string
  channelId: string
}

let toastSeed = 0
const SESSION_KEY = 'dihseek.session.v1'
const RED_ACCENTS = ['#ff4d5e', '#dc2626', '#ea0202', '#ff4a4a', '#991b1b', '#f87171']

function saveSession(username: string) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify({ username, savedAt: Date.now() }))
  } catch {
    /* storage unavailable */
  }
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY)
  } catch {
    /* storage unavailable */
  }
}

function readStoredSession(): string {
  try {
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return ''
    const trimmed = raw.trim()
    if (!trimmed.startsWith('{')) return trimmed.slice(0, 32)
    const parsed = JSON.parse(trimmed) as { username?: string }
    return typeof parsed?.username === 'string' ? parsed.username : ''
  } catch {
    return ''
  }
}

export default function App() {
  const [profile, setProfile] = usePersistentState<Profile>('dihseek.profile.v2', DEFAULT_PROFILE)
  const [settings, setSettings] = usePersistentState<AppSettings>(
    'dihseek.settings.v1',
    DEFAULT_SETTINGS,
  )
  const [messagesByChannel, setMessagesByChannel] = usePersistentState<
    Record<string, ChatMessage[]>
  >('dihseek.messages.v3', INITIAL_MESSAGES)
  const [accounts, setAccounts] = usePersistentState<Record<string, Profile>>(
    'dihseek.accounts.v1',
    {},
  )
  const [social, setSocial] = usePersistentState<SocialStore>('dihseek.social.v1', {})
  const [servers, setServers] = usePersistentState<Record<string, Server>>(
    'dihseek.servers.v1',
    DEFAULT_SERVERS,
  )
  const [activity, setActivity] = usePersistentState<ActivityStats>(
    'dihseek.activity.v1',
    emptyActivity(),
  )
  const [rewards, setRewards] = usePersistentState<RewardsState>(
    'dihseek.rewards.v1',
    INITIAL_REWARDS,
  )
  const [gems, setGems] = usePersistentState<GemsState>('dihseek.gems.v1', INITIAL_GEMS)
  const [voiceSeconds, setVoiceSeconds] = usePersistentState<Record<string, number>>(
    'dihseek.voice-time.v1',
    {},
  )

  const [signedIn, setSignedIn] = useState(() => readStoredSession() === profile.username)
  const [addingAccount, setAddingAccount] = useState(false)
  const [view, setView] = useState<ViewId>('community')
  const [activeServerId, setActiveServerId] = useState(BUILTIN_SERVER_ID)
  const [activeChannel, setActiveChannel] = useState<Channel>(DEFAULT_CHANNEL)
  const [popoutId, setPopoutId] = useState<string | null>(null)
  const [popoutAccount, setPopoutAccount] = useState<string | null>(null)
  const [dmTarget, setDmTarget] = useState<string | null>(null)
  const [switchFx, setSwitchFx] = useState<{
    username: string
    displayName: string
    avatar: string
    frame: Profile['avatarFrame']
  } | null>(null)
  const [membersOpen, setMembersOpen] = useState(true)
  const [serversOpen, setServersOpen] = useState(false)
  const [serverHubTab, setServerHubTab] = useState<ServerHubTab | null>(null)
  const [serverSettingsOpen, setServerSettingsOpen] = useState(false)
  const [channelSettingsId, setChannelSettingsId] = useState<string | null>(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [settingsTab, setSettingsTab] = useState<SettingsTab>('profile')
  const [rewardsOpen, setRewardsOpen] = useState(false)
  const [rewardsTab, setRewardsTab] = useState<RewardsTab>('Advent Calendar')
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  const [updateRelease, setUpdateRelease] = useState<UpdateRelease | null>(null)
  const [desktopUpdate, setDesktopUpdate] = useState<DesktopUpdateState | null>(null)
  const [dismissedUpdates, setDismissedUpdates] = usePersistentState<string[]>(
    UPDATE_DISMISSED_KEY,
    [],
  )
  const [muteState, setMuteState] = useState({ muted: false, deafened: false })
  const [voiceRoom, setVoiceRoom] = useState<VoiceRoom | null>(null)
  const [voiceConnecting, setVoiceConnecting] = useState(false)
  const [voiceMicAvailable, setVoiceMicAvailable] = useState(false)
  const [voiceStartedAt, setVoiceStartedAt] = useState<number | null>(null)
  const [voiceLevel, setVoiceLevel] = useState(0)
  const [voiceParticipants, setVoiceParticipants] = useState<VoiceParticipant[]>([])
  const [voiceSharing, setVoiceSharing] = useState(false)
  const [voiceScreenStream, setVoiceScreenStream] = useState<MediaStream | null>(null)
  const [voiceChatOpen, setVoiceChatOpen] = useState(false)
  const [manualEnergy, setManualEnergy] = useState(false)
  const [autoEnergy, setAutoEnergy] = useState(false)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const voiceStreamRef = useRef<MediaStream | null>(null)
  const voiceContextRef = useRef<AudioContext | null>(null)
  const voiceLevelTimer = useRef<number | null>(null)
  const voiceRequestRef = useRef(0)
  const voiceSessionRef = useRef<VoiceSession | null>(null)
  const screenStreamRef = useRef<MediaStream | null>(null)
  const deafenMutedRef = useRef(false)
  const customFontFace = useRef<FontFace | null>(null)
  const usernameRef = useRef(profile.username)
  const gemSeedRef = useRef(false)

  const notify = useCallback((text: string) => {
    const id = ++toastSeed
    setToasts((prev) => [...prev.slice(-3), { id, text }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id))
    }, 3400)
  }, [])

  /* Drop data saved by older builds. */
  useEffect(() => {
    for (const key of [
      'gamene.g.profile.v2',
      'gamene.g.settings.v2',
      'gamene.g.messages.v2',
      'dihseek.profile.v1',
      'dihseek.messages.v1',
      'dihseek.messages.v2',
      'dihseek.accounts.v0',
    ]) {
      try {
        localStorage.removeItem(key)
      } catch {
        /* storage unavailable */
      }
    }
  }, [])

  /*
   * Move the old black/red default to the neutral Discord default once.
   * Anyone who later picks Obsidian keeps it, because the marker stays set.
   */
  useEffect(() => {
    const marker = 'dihseek.ui.default-theme.v3'
    try {
      if (localStorage.getItem(marker)) return
      localStorage.setItem(marker, '1')
    } catch {
      return
    }
    setSettings((prev) => {
      const theme = prev.theme === 'dark' ? 'discord' : prev.theme
      const accent = RED_ACCENTS.includes(prev.accent.toLowerCase())
        ? '#4e5058'
        : prev.accent
      if (theme === prev.theme && accent === prev.accent) return prev
      return { ...prev, theme, accent }
    })
  }, [setSettings])

  /*
   * Installed builds use the Electron updater, which can download and install
   * without leaving the app. Browser builds read the public GitHub release and
   * link to the installer. Both paths fail silently so a network hiccup never
   * interrupts normal use.
   */
  useEffect(() => {
    let cancelled = false
    const desktop = window.dihseekDesktop?.updates
    const accept = (release: UpdateRelease | null) => {
      if (cancelled || !release) return
      if (compareVersions(release.version, APP_VERSION) <= 0) return
      setUpdateRelease(release)
    }
    const fallback = () => {
      void fetchLatestGitHubRelease()
        .then((release) => {
          if (release) accept(release)
          else void fetchUpdateRelease().then(accept)
        })
        .catch(() => {
          void fetchUpdateRelease().then(accept)
        })
    }
    if (desktop) {
      const unsubscribe = desktop.onStatus((status) => {
        if (cancelled) return
        setDesktopUpdate(status)
        if (
          (status.state === 'update-available' || status.state === 'update-downloaded') &&
          status.version
        ) {
          accept({
            version: status.version.replace(/^v/i, ''),
            title: status.releaseName || 'DihSeek update',
            date: '',
            notes: status.releaseNotes ?? [],
            downloadUrl: status.releaseUrl || '',
          })
        }
        if (status.state === 'disabled') fallback()
      })
      void desktop.check()
      return () => {
        cancelled = true
        unsubscribe()
      }
    }
    fallback()
    return () => {
      cancelled = true
    }
  }, [])

  /* Fresh daily activity counters. */
  useEffect(() => {
    if (activity.date !== todayKey()) setActivity(emptyActivity())
  }, [activity.date, setActivity])

  /* Messages written by early builds used a placeholder author id. */
  useEffect(() => {
    let changed = false
    const next: Record<string, ChatMessage[]> = {}
    for (const [channelId, list] of Object.entries(messagesByChannel)) {
      next[channelId] = list.map((message) => {
        if (message.authorId !== 'vivi') return message
        changed = true
        return { ...message, authorId: CURRENT_USER_ID }
      })
    }
    if (changed) setMessagesByChannel(next)
  }, [messagesByChannel, setMessagesByChannel])

  /* Builds before voice rooms stored live-user as a plain text channel. */
  useEffect(() => {
    const marker = 'dihseek.voice-migration.v1'
    try {
      if (localStorage.getItem(marker)) return
    } catch {
      /* storage unavailable — still apply the in-memory fix */
    }
    setServers((prev) => {
      const server = prev[BUILTIN_SERVER_ID]
      if (!server) return prev
      let changed = false
      const categories = server.categories.map((category) => ({
        ...category,
        channels: category.channels.map((channel) => {
          if (channel.kind || channel.id !== 'live-user') return channel
          changed = true
          return { ...channel, kind: 'voice' as const }
        }),
      }))
      return changed
        ? { ...prev, [BUILTIN_SERVER_ID]: { ...server, categories } }
        : prev
    })
    try {
      localStorage.setItem(marker, '1')
    } catch {
      /* storage unavailable */
    }
  }, [setServers])

  /* Older default roles used a blue-grey name. Role names now fall back to white. */
  useEffect(() => {
    setServers((prev) => {
      let changed = false
      const next: Record<string, Server> = {}
      for (const [id, server] of Object.entries(prev)) {
        let serverChanged = false
        const roles = server.roles.map((role) => {
          if (
            role.default &&
            !role.style &&
            role.color.toLowerCase() === '#b6c2da'
          ) {
            serverChanged = true
            return { ...role, color: '#ffffff' }
          }
          return role
        })
        changed = changed || serverChanged
        next[id] = serverChanged ? { ...server, roles } : server
      }
      return changed ? next : prev
    })
  }, [setServers])

  /* One-time refresh from the navy palette to the black / cyan theme. */
  useEffect(() => {
    const marker = 'dihseek.visual-refresh.v1'
    try {
      if (localStorage.getItem(marker)) return
      localStorage.setItem(marker, '1')
    } catch {
      /* storage unavailable — still apply the in-memory update */
    }
    setSettings((prev) => {
      const accent =
        prev.accentMode === 'default' && prev.accent.toLowerCase() === '#4a9eff'
          ? DEFAULT_SETTINGS.accent
          : prev.accent
      const dim = prev.wallpaper.dim === 45 ? DEFAULT_SETTINGS.wallpaper.dim : prev.wallpaper.dim
      if (accent === prev.accent && dim === prev.wallpaper.dim) return prev
      return {
        ...prev,
        accent,
        wallpaper: { ...prev.wallpaper, dim },
      }
    })
  }, [setSettings])

  useEffect(() => {
    document.documentElement.lang = settings.language
  }, [settings.language])

  /* Load a user-uploaded font into the document. */
  useEffect(() => {
    const previous = customFontFace.current
    if (previous) {
      document.fonts.delete(previous)
      customFontFace.current = null
    }
    if (!profile.customFontData) return
    let cancelled = false
    const face = new FontFace(CUSTOM_FONT_FAMILY, `url(${profile.customFontData})`)
    face
      .load()
      .then((loaded) => {
        if (cancelled) return
        document.fonts.add(loaded)
        customFontFace.current = loaded
      })
      .catch(() => {
        /* unsupported font file — fall back silently */
      })
    return () => {
      cancelled = true
    }
  }, [profile.customFontData])

  /* Energy saver auto mode after three minutes without activity. */
  useEffect(() => {
    if (!settings.energySaver) {
      setAutoEnergy(false)
      return
    }
    let timer = 0
    const arm = () => {
      setAutoEnergy(false)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setAutoEnergy(true), 3 * 60 * 1000)
    }
    const events: (keyof WindowEventMap)[] = [
      'mousemove',
      'mousedown',
      'keydown',
      'touchstart',
      'wheel',
    ]
    for (const event of events) window.addEventListener(event, arm, { passive: true })
    arm()
    return () => {
      window.clearTimeout(timer)
      for (const event of events) window.removeEventListener(event, arm)
    }
  }, [settings.energySaver])

  /* Keep the account directory in sync with profile edits. Debounced so a
     burst of typing does not rewrite the account store on every keystroke. */
  useEffect(() => {
    if (!signedIn) return
    const timer = window.setTimeout(() => {
      setAccounts((prev) => {
        if (prev[profile.username] === profile) return prev
        const next: Record<string, Profile> = { ...prev, [profile.username]: profile }
        if (usernameRef.current !== profile.username && next[usernameRef.current]) {
          delete next[usernameRef.current]
        }
        return next
      })
      usernameRef.current = profile.username
    }, 300)
    return () => window.clearTimeout(timer)
  }, [profile, signedIn, setAccounts])

  /* A frame that was already equipped before the collection update (or set by
     an older build) stays usable instead of becoming locked under the owner. */
  useEffect(() => {
    if (!signedIn) return
    const equipped = profile.avatarFrame
    if (!equipped || equipped === 'none') return
    setRewards((prev) =>
      prev.frames.includes(equipped)
        ? prev
        : { ...prev, frames: [...prev.frames, equipped] },
    )
  }, [profile.avatarFrame, setRewards, signedIn])

  /* Gems used to be a single device-wide pool. Give every local account its own
     wallet seeded from that pool once, so existing balances are not lost. */
  useEffect(() => {
    if (gemSeedRef.current) return
    gemSeedRef.current = true
    const legacyBalance = normalizeGemAmount(rewards.gems)
    setGems((prev) => {
      const balances = { ...prev.balances }
      let changed = false
      for (const account of Object.values(accounts)) {
        const key = gemAccountKey(account)
        if (balances[key] === undefined) {
          balances[key] = legacyBalance
          changed = true
        }
      }
      return changed ? { ...prev, balances } : prev
    })
  }, [accounts, rewards.gems, setGems])

  /* Keep wallets attached to renamed accounts. */
  useEffect(() => {
    if (!signedIn) return
    const previous = usernameRef.current
    const next = profile.username
    if (!previous || previous === next) return
    const from = previous.trim().toLowerCase()
    const to = gemAccountKey(profile)
    setGems((prev) => {
      const oldBalance = prev.balances[from]
      const oldTransfer = prev.transfers[from]
      if (oldBalance === undefined && oldTransfer === undefined) return prev
      const balances = { ...prev.balances }
      const transfers = { ...prev.transfers }
      if (oldBalance !== undefined) {
        balances[to] = oldBalance
        delete balances[from]
      }
      if (oldTransfer !== undefined) {
        transfers[to] = oldTransfer
        delete transfers[from]
      }
      return { ...prev, balances, transfers }
    })
  }, [profile, signedIn, setGems])

  /* Permanent local identities and legacy data migrations. */
  useEffect(() => {
    setAccounts((prev) => {
      let changed = false
      const next: Record<string, Profile> = {}
      for (const [username, account] of Object.entries(prev)) {
        const legacyLabel = account.customBadge?.label === 'PREMIUM'
        if (account.userId && account.grantedBadges && !legacyLabel) {
          next[username] = account
          continue
        }
        changed = true
        next[username] = {
          ...account,
          userId: account.userId ?? userIdFor(account, username),
          grantedBadges: account.grantedBadges ?? account.badges ?? [],
          customBadge: {
            ...(account.customBadge ?? DEFAULT_PROFILE.customBadge!),
            label: legacyLabel ? 'DIHSEEK+' : account.customBadge?.label ?? 'DIHSEEK+',
          },
        }
      }
      return changed ? next : prev
    })
    setProfile((prev) => {
      const legacyLabel = prev.customBadge?.label === 'PREMIUM'
      if (prev.userId && !legacyLabel) return prev
      return {
        ...prev,
        userId: prev.userId ?? userIdFor(prev, prev.username),
        customBadge: prev.customBadge
          ? {
              ...prev.customBadge,
              label: legacyLabel ? 'DIHSEEK+' : prev.customBadge.label,
            }
          : prev.customBadge,
      }
    })
  }, [setAccounts, setProfile])

  const energyActive = manualEnergy || autoEnergy

  /* Cursor spotlight used by the card glow appearance setting. Only the card
     under the pointer receives coordinates, so a single pseudo-element repaints
     and the rest of the interface stays still. */
  useEffect(() => {
    if (!settings.glowCards || settings.reduceMotion || energyActive) return
    const selector = [
      '.theme-card',
      '.wallpaper-card',
      '.account-card',
      '.settings-hint-card',
      '.profile-card-preview',
      '.profile-popout',
      '.frame-card',
      '.gems-card',
      '.advent-card',
      '.missions-card',
      '.leaderboard-card',
      '.shop-card',
      '.server-invite-card',
      '.server-danger-card',
      '.teammate-card',
      '.game-card',
      '.friends-self-card',
      '.tag-preview-card',
    ].join(',')
    let frame = 0
    let event: PointerEvent | null = null
    let activeCard: HTMLElement | null = null
    const clearCard = () => {
      if (!activeCard) return
      activeCard.style.removeProperty('--glow-x')
      activeCard.style.removeProperty('--glow-y')
      activeCard = null
    }
    const paint = () => {
      frame = 0
      if (!event) return
      if (event.pointerType === 'touch') {
        clearCard()
        return
      }
      const source = event.target
      const target =
        source instanceof Element ? source.closest(selector) : null
      if (!(target instanceof HTMLElement)) {
        clearCard()
        return
      }
      if (target !== activeCard) {
        clearCard()
        activeCard = target
      }
      const rect = target.getBoundingClientRect()
      target.style.setProperty('--glow-x', `${event.clientX - rect.left}px`)
      target.style.setProperty('--glow-y', `${event.clientY - rect.top}px`)
    }
    const onMove = (next: PointerEvent) => {
      event = next
      if (!frame) frame = window.requestAnimationFrame(paint)
    }
    const onLeave = () => {
      event = null
      clearCard()
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    window.addEventListener('scroll', onLeave, true)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerleave', onLeave)
      window.removeEventListener('scroll', onLeave, true)
      if (frame) window.cancelAnimationFrame(frame)
      clearCard()
    }
  }, [energyActive, settings.glowCards, settings.reduceMotion])

  const activeServer =
    servers[activeServerId] ?? servers[BUILTIN_SERVER_ID] ?? DEFAULT_SERVERS[BUILTIN_SERVER_ID]
  const accessibleServers = useMemo(
    () => visibleServers(servers, profile.username),
    [servers, profile.username],
  )
  const requestedChannel =
    findChannel(activeServer, activeChannel.id) ??
    firstChannel(activeServer) ??
    activeChannel
  const serverChannels = serverChannelList(activeServer)
  const visibleServerChannels = serverChannels.filter((channel) =>
    channelPermission(activeServer, channel, profile.username, 'view'),
  )
  // A persisted channel may be hidden from the role that is signed in now.
  // Never render it just because it is still the stored selection.
  const currentChannel = channelPermission(
    activeServer,
    requestedChannel,
    profile.username,
    'view',
  )
    ? requestedChannel
    : visibleServerChannels[0] ?? requestedChannel
  const voiceServer = voiceRoom ? servers[voiceRoom.serverId] : undefined
  const voiceChannel =
    voiceRoom && voiceServer
      ? findChannel(voiceServer, voiceRoom.channelId)
      : undefined
  const activeCallChannel =
    voiceChannel &&
    voiceServer?.id === activeServer.id &&
    voiceChannel.kind === 'voice'
      ? voiceChannel
      : undefined
  const canSpeakInCall =
    voiceChannel && voiceServer
      ? channelPermission(voiceServer, voiceChannel, profile.username, 'speak')
      : true
  const selfMembership = memberOf(activeServer, profile.username)
  const selfRole = selfMembership ? highestRole(activeServer, selfMembership) : undefined
  const currentPermissions = {
    view: channelPermission(activeServer, currentChannel, profile.username, 'view'),
    send: channelPermission(activeServer, currentChannel, profile.username, 'send'),
    attach: channelPermission(activeServer, currentChannel, profile.username, 'attach'),
    addReactions: channelPermission(activeServer, currentChannel, profile.username, 'addReactions'),
    manageMessages: channelPermission(
      activeServer,
      currentChannel,
      profile.username,
      'manageMessages',
    ),
    pinMessages: channelPermission(activeServer, currentChannel, profile.username, 'pinMessages'),
    sendVoiceMessages: channelPermission(
      activeServer,
      currentChannel,
      profile.username,
      'sendVoiceMessages',
    ),
    manageChannel: channelPermission(
      activeServer,
      currentChannel,
      profile.username,
      'manageChannel',
    ),
    managePermissions: channelPermission(
      activeServer,
      currentChannel,
      profile.username,
      'managePermissions',
    ),
    connect: channelPermission(activeServer, currentChannel, profile.username, 'connect'),
    speak: channelPermission(activeServer, currentChannel, profile.username, 'speak'),
  }

  const members = useMemo(() => {
    const entries = [...activeServer.members]
    if (!entries.some((entry) => entry.username === profile.username)) {
      entries.push({ username: profile.username, roleIds: [], joinedAt: '' })
    }
    const rank = new Map(activeServer.roles.map((role, index) => [role.id, index]))
    const rows: Member[] = []
    for (const serverMember of entries) {
      const account =
        serverMember.username === profile.username ? profile : accounts[serverMember.username]
      if (!account) continue
      const isSelf = serverMember.username === profile.username
      const role = highestRole(activeServer, serverMember)
      const allRoles = serverRolesFor(servers, account.username)
      rows.push({
        id: memberIdFor(account.username),
        userId: account.userId,
        name: account.displayName.trim() || account.username,
        username: account.username,
        role: role?.name ?? 'MEMBER',
        roleColor: role?.color ?? ROLE_COLORS.MEMBER,
        roleId: role?.id,
        roleStyle: role?.style,
        nameScope: 'server',
        roleHoist: role?.hoist,
        roles: allRoles.map((entry) => entry.role),
        serverRoles: allRoles,
        serverTags: visibleServerTags(
          serverTagsFor(servers, account.username),
          account.serverTag,
        ),
        badges: account.badges ?? [],
        customBadge: account.customBadge,
        premium: premiumAccount(account, servers),
        status: isSelf && settings.privacy.showOnlineStatus ? account.status : 'offline',
        about: account.about,
        activity:
          isSelf && settings.privacy.showActivity && account.spotify
            ? `Listening to Spotify · ${account.spotify}`
            : undefined,
        hue: isSelf ? 268 : 210,
        avatar: account.avatar || undefined,
        avatarFrame: account.avatarFrame,
        banner: account.banner || undefined,
        bannerPreset: account.bannerPreset,
        profileBackdrop: account.profileBackdrop,
        nameStyle: account.nameStyle,
        memberSince: account.memberSince,
        games: account.games,
        isSelf,
      })
    }
    rows.sort((a, b) => {
      const rankA = a.roleId ? rank.get(a.roleId) ?? 99 : 99
      const rankB = b.roleId ? rank.get(b.roleId) ?? 99 : 99
      if (rankA !== rankB) return rankA - rankB
      return a.name.localeCompare(b.name)
    })
    return rows
  }, [activeServer, accounts, profile, servers, settings.privacy.showActivity, settings.privacy.showOnlineStatus])

  const selfMember =
    members.find((member) => member.isSelf) ??
    accountToMember(profile, servers)
  const isFounder = servers[BUILTIN_SERVER_ID]?.ownerUsername === profile.username
  const isDeveloper = developerAccount(profile, servers)
  const isPremium = premiumAccount(profile, servers)

  /* Crimson is a DihSeek+ theme. Free accounts fall back to the Discord default. */
  useEffect(() => {
    if (isPremium) return
    setSettings((prev) => {
      if (prev.theme !== 'crimson') return prev
      return {
        ...prev,
        theme: 'discord',
        accent: RED_ACCENTS.includes(prev.accent.toLowerCase())
          ? '#4e5058'
          : prev.accent,
      }
    })
  }, [isPremium, setSettings])

  const selfGems = gemBalance(gems, profile.username)
  const selfGemsSentToday = gemsSentToday(gems, profile.username)
  const gemTransferRemaining = Math.max(0, DAILY_GEM_TRANSFER_LIMIT - selfGemsSentToday)

  const updateSelfGems = useCallback(
    (value: number | ((current: number) => number)) => {
      setGems((prev) => {
        const key = gemAccountKey(profile)
        const current = prev.balances[key] ?? STARTING_GEMS
        const requested = typeof value === 'function' ? value(current) : value
        const next = normalizeGemAmount(requested)
        if (next === current && prev.balances[key] !== undefined) return prev
        return { ...prev, balances: { ...prev.balances, [key]: next } }
      })
    },
    [profile, setGems],
  )

  const ensureGemWallet = (username: string, balance = STARTING_GEMS) => {
    setGems((prev) => {
      const key = username.trim().toLowerCase()
      if (prev.balances[key] !== undefined) return prev
      return { ...prev, balances: { ...prev.balances, [key]: balance } }
    })
  }

  const transferGems = (targetUsername: string, rawAmount: number) => {
    if (!isPremium) {
      return { ok: false, error: 'DihSeek+ is required to send gems.' }
    }
    const target = accounts[targetUsername]
    if (!target) {
      return { ok: false, error: 'That account is not available on this device.' }
    }
    if (target.username === profile.username) {
      return { ok: false, error: 'Choose a different account to send gems to.' }
    }
    const amount = normalizeGemAmount(rawAmount)
    if (amount <= 0) {
      return { ok: false, error: 'Enter an amount greater than zero.' }
    }
    const fromKey = gemAccountKey(profile)
    const toKey = gemAccountKey(target)
    const balance = gems.balances[fromKey] ?? STARTING_GEMS
    if (amount > balance) {
      return { ok: false, error: `You only have ${balance.toLocaleString('en-US')} gems.` }
    }
    const used = gemsSentToday(gems, profile.username)
    if (used + amount > DAILY_GEM_TRANSFER_LIMIT) {
      return {
        ok: false,
        error: `Daily limit reached. You can send ${
          Math.max(0, DAILY_GEM_TRANSFER_LIMIT - used).toLocaleString('en-US')
        } more gems today.`,
      }
    }
    setGems((prev) => {
      const currentFrom = prev.balances[fromKey] ?? STARTING_GEMS
      if (currentFrom < amount) return prev
      const currentUsed = gemsSentToday(prev, profile.username)
      if (currentUsed + amount > DAILY_GEM_TRANSFER_LIMIT) return prev
      return {
        ...prev,
        balances: {
          ...prev.balances,
          [fromKey]: currentFrom - amount,
          [toKey]: (prev.balances[toKey] ?? STARTING_GEMS) + amount,
        },
        transfers: {
          ...prev.transfers,
          [fromKey]: {
            date: gemDayKey(),
            amount: currentUsed + amount,
          },
        },
      }
    })
    notify(
      `Sent ${amount.toLocaleString('en-US')} gems to @${target.username}`,
    )
    return { ok: true }
  }

  const developerGrantGems = (username: string, rawAmount: number) => {
    if (!isDeveloper) {
      notify('Developer access is required for that action.')
      return
    }
    const target = accounts[username]
    if (!target) {
      notify(`No local account found for @${username}.`)
      return
    }
    const amount = normalizeGemAmount(rawAmount)
    if (amount <= 0) {
      notify('Enter a whole number of gems greater than zero.')
      return
    }
    setGems((prev) => {
      const key = gemAccountKey(target)
      const current = prev.balances[key] ?? STARTING_GEMS
      return {
        ...prev,
        balances: {
          ...prev.balances,
          [key]: Math.min(Number.MAX_SAFE_INTEGER, current + amount),
        },
      }
    })
    notify(`Granted ${amount.toLocaleString('en-US')} gems to @${target.username}`)
  }

  /**
   * Badges are earned, never self-granted. Staff badges come from the admin
   * panel, while activity badges unlock through things the account actually did.
   */
  const badgeStatus = useMemo(() => {
    const granted = new Set(profile.grantedBadges ?? [])
    const equipped = new Set(profile.badges ?? [])
    const messageCount = Object.values(messagesByChannel)
      .flat()
      .filter((message) => message.authorId === memberIdFor(profile.username)).length
    const joinedAt = Date.parse(profile.memberSince)
    const memberDays = Number.isFinite(joinedAt)
      ? Math.max(0, Math.floor((Date.now() - joinedAt) / 86_400_000))
      : 0
    const ownsServer = Object.values(servers).some(
      (server) => server.ownerUsername === profile.username,
    )
    const hasGame =
      (profile.games ?? []).length > 0 ||
      Object.values(profile.connections ?? {}).some(Boolean)

    const status: Record<string, { earned: boolean; requirement: string }> = {
      founder: {
        earned: isDeveloper,
        requirement: isDeveloper ? 'DihSeek founder access' : 'Reserved for the DihSeek founder',
      },
      admin: {
        earned: isDeveloper,
        requirement: isDeveloper ? 'Administrator access' : 'Granted from the Admin panel',
      },
      mod: {
        earned: granted.has('mod'),
        requirement: 'Granted from the Admin panel for moderation',
      },
      community: {
        earned: messageCount >= 10 || granted.has('community'),
        requirement: `${Math.min(messageCount, 10)}/10 messages sent in chats`,
      },
      bot: {
        earned: granted.has('bot'),
        requirement: 'Granted to bot accounts from the Admin panel',
      },
      premium: {
        earned: isPremium,
        requirement: isPremium ? 'Included with DihSeek+' : 'Unlocked with DihSeek+',
      },
      manager: {
        earned: ownsServer || granted.has('manager'),
        requirement: ownsServer ? 'You own a server' : 'Create or own a server',
      },
      og: {
        earned: memberDays >= 30 || granted.has('og'),
        requirement:
          memberDays >= 30
            ? 'Member for 30+ days'
            : `Member for ${memberDays}/30 days`,
      },
      gameseek: {
        earned: hasGame || granted.has('gameseek'),
        requirement: hasGame ? 'Game linked to your profile' : 'Add a game to your profile',
      },
      'admin-panel': {
        earned: isDeveloper,
        requirement: isDeveloper ? 'Admin panel access' : 'Granted from the Admin panel',
      },
    }
    for (const id of equipped) {
      /* DihSeek+ badges disappear when the entitlement is removed. */
      if (id === 'premium') continue
      if (status[id]) status[id] = { ...status[id], earned: true }
    }
    return status
  }, [profile, servers, messagesByChannel, isDeveloper, isPremium])

  const stopVoiceRoom = useCallback(
    (announce = true) => {
      voiceRequestRef.current += 1
      if (voiceLevelTimer.current !== null) {
        window.clearInterval(voiceLevelTimer.current)
        voiceLevelTimer.current = null
      }
      voiceSessionRef.current?.stop()
      voiceSessionRef.current = null
      voiceStreamRef.current?.getAudioTracks().forEach((track) => track.stop())
      voiceStreamRef.current = null
      screenStreamRef.current?.getTracks().forEach((track) => track.stop())
      screenStreamRef.current = null
      deafenMutedRef.current = false
      setVoiceScreenStream(null)
      setVoiceSharing(false)
      setVoiceParticipants([])
      const context = voiceContextRef.current
      voiceContextRef.current = null
      if (context) void context.close().catch(() => undefined)
      setVoiceLevel(0)
      setVoiceRoom(null)
      setVoiceConnecting(false)
      setVoiceMicAvailable(false)
      setVoiceStartedAt(null)
      if (announce) notify('Left voice channel')
    },
    [notify],
  )

  const joinVoiceRoom = useCallback(
    async (channel: Channel) => {
      if (voiceConnecting) return
      if (channel.kind !== 'voice') {
        notify('Voice chat is only available in voice channels.')
        return
      }
      const server = servers[activeServer.id] ?? activeServer
      if (!memberOf(server, profile.username)) {
        notify('Join this server before starting voice chat.')
        return
      }
      if (!channelPermission(server, channel, profile.username, 'connect')) {
        notify('You do not have permission to join voice in this channel.')
        return
      }
      const canSpeak = channelPermission(server, channel, profile.username, 'speak')
      if (voiceRoom?.serverId === server.id && voiceRoom.channelId === channel.id) return
      if (voiceRoom) stopVoiceRoom(false)
      const requestId = ++voiceRequestRef.current
      setVoiceConnecting(true)

      let stream: MediaStream | null = null
      let micIssue: 'denied' | 'timeout' | 'missing' | 'unsupported' | 'failed' | '' = ''

      // A denied permission would leave getUserMedia pending. Check it first so
      // the room can still open in listen-only mode right away.
      let permissionDenied = false
      try {
        const status = await navigator.permissions?.query({
          name: 'microphone' as PermissionName,
        })
        permissionDenied = status?.state === 'denied'
      } catch {
        /* The Permissions API does not always expose microphone state. */
      }

      if (!navigator.mediaDevices?.getUserMedia) {
        micIssue = 'unsupported'
      } else if (permissionDenied) {
        micIssue = 'denied'
      } else {
        const preferredDevice = settings.voice.inputDevice
        const mediaPromise = navigator.mediaDevices.getUserMedia({
          audio: {
            ...(preferredDevice && preferredDevice !== 'default'
              ? { deviceId: { exact: preferredDevice } }
              : {}),
            echoCancellation: settings.voice.echoCancellation,
            noiseSuppression: settings.voice.noiseSuppression,
            autoGainControl: settings.voice.autoSensitivity,
          },
        })
        let timer = 0
        const outcome = await Promise.race([
          mediaPromise
            .then((value) => ({ stream: value }))
            .catch((error: unknown) => ({ error })),
          new Promise<{ timeout: true }>((resolve) => {
            timer = window.setTimeout(() => resolve({ timeout: true }), 8000)
          }),
        ])
        window.clearTimeout(timer)
        if ('stream' in outcome) {
          stream = outcome.stream
        } else if ('timeout' in outcome) {
          micIssue = 'timeout'
          // If the prompt is answered later, release the microphone immediately.
          void mediaPromise
            .then((late) => late.getTracks().forEach((track) => track.stop()))
            .catch(() => undefined)
        } else {
          const error = 'error' in outcome ? outcome.error : undefined
          const name = error instanceof DOMException ? error.name : ''
          micIssue =
            name === 'NotAllowedError' || name === 'SecurityError'
              ? 'denied'
              : name === 'NotFoundError' || name === 'OverconstrainedError'
                ? 'missing'
                : 'failed'
        }
      }

      if (voiceRequestRef.current !== requestId) {
        stream?.getTracks().forEach((track) => track.stop())
        return
      }

      const nextMuted = !stream || !canSpeak ? true : muteState.muted

      if (stream) {
        voiceStreamRef.current = stream
        stream.getAudioTracks().forEach((track) => {
          track.enabled = canSpeak && !nextMuted
          track.onended = () => {
            if (voiceRequestRef.current !== requestId) return
            stopVoiceRoom(false)
            notify('Microphone disconnected — voice chat stopped.')
          }
        })
        try {
          const context = new AudioContext()
          const source = context.createMediaStreamSource(stream)
          const analyser = context.createAnalyser()
          analyser.fftSize = 512
          analyser.smoothingTimeConstant = 0.72
          source.connect(analyser)
          const data = new Uint8Array(analyser.frequencyBinCount)
          voiceContextRef.current = context
          voiceLevelTimer.current = window.setInterval(() => {
            analyser.getByteFrequencyData(data)
            let sum = 0
            for (const value of data) sum += value
            const level = Math.min(100, Math.round((sum / data.length / 110) * 100))
            setVoiceLevel(level)
            voiceSessionRef.current?.setSpeaking(level >= 14 && !nextMuted)
          }, 100)
        } catch {
          /* The level meter is optional; voice chat still works without it. */
        }
      }

      const session = new VoiceSession({
        roomKey: `${server.id}:${channel.id}`,
        identity: {
          username: profile.username,
          name: selfMember?.name ?? profile.displayName,
          avatar: profile.avatar || undefined,
          avatarFrame: profile.avatarFrame,
          hue: selfMember?.hue ?? 210,
        },
        micStream: stream,
        muted: nextMuted,
        deafened: false,
        onParticipants: setVoiceParticipants,
        onError: notify,
      })
      voiceSessionRef.current = session
      session.start()

      setVoiceRoom({ serverId: server.id, channelId: channel.id })
      setVoiceStartedAt(Date.now())
      setVoiceMicAvailable(Boolean(stream))
      deafenMutedRef.current = false
      setMuteState((prev) => ({
        ...prev,
        muted: nextMuted,
        deafened: false,
      }))
      setVoiceConnecting(false)
      setVoiceChatOpen(false)

      if (micIssue) {
        const reason =
          micIssue === 'denied'
            ? 'the browser blocked the microphone — allow it, then rejoin to speak'
            : micIssue === 'timeout'
              ? 'the microphone prompt timed out — allow it, then rejoin to speak'
              : micIssue === 'missing'
                ? 'no usable microphone was found — pick one in Voice settings'
                : micIssue === 'unsupported'
                  ? 'this browser cannot capture audio'
                  : 'the microphone could not start'
        notify(`Joined ${channel.label} without a mic — ${reason}.`)
        return
      }

      if (!canSpeak) {
        notify(`Joined ${channel.label} muted — your role cannot speak here.`)
        return
      }

      notify(
        muteState.muted ? `Joined ${channel.label} muted` : `Voice mic live — ${channel.label}`,
      )
    },
    [
      activeServer,
      muteState.muted,
      notify,
      profile,
      selfMember,
      servers,
      settings.voice,
      stopVoiceRoom,
      voiceConnecting,
      voiceRoom,
    ],
  )

  useEffect(() => {
    return () => {
      if (voiceLevelTimer.current !== null) window.clearInterval(voiceLevelTimer.current)
      voiceSessionRef.current?.stop()
      voiceSessionRef.current = null
      voiceStreamRef.current?.getAudioTracks().forEach((track) => track.stop())
      screenStreamRef.current?.getTracks().forEach((track) => track.stop())
      screenStreamRef.current = null
      if (voiceContextRef.current) void voiceContextRef.current.close().catch(() => undefined)
    }
  }, [])

  useEffect(() => {
    if (signedIn) return
    if (voiceRoom || voiceStreamRef.current) stopVoiceRoom(false)
  }, [signedIn, stopVoiceRoom, voiceRoom])

  useEffect(() => {
    if (!voiceRoom) return
    const server = servers[voiceRoom.serverId]
    const channel = server ? findChannel(server, voiceRoom.channelId) : undefined
    if (!server || !channel || channel.kind !== 'voice' || !memberOf(server, profile.username)) {
      stopVoiceRoom(false)
    }
  }, [servers, voiceRoom, profile.username, stopVoiceRoom])

  /* Voice time is tracked per local account so friend cards can show it. */
  useEffect(() => {
    if (!voiceRoom) return
    const username = profile.username
    let lastTick = Date.now()
    const commit = () => {
      const now = Date.now()
      const elapsed = Math.floor((now - lastTick) / 1000)
      if (elapsed <= 0) return
      lastTick += elapsed * 1000
      setVoiceSeconds((prev) => ({
        ...prev,
        [username]: (prev[username] ?? 0) + elapsed,
      }))
    }
    const timer = window.setInterval(commit, 10000)
    return () => {
      window.clearInterval(timer)
      commit()
    }
  }, [profile.username, setVoiceSeconds, voiceRoom])

  const membersById = useMemo(() => {
    const map: Record<string, Member> = {}
    for (const member of members) map[member.id] = member
    return map
  }, [members])

  const accountPopoutProfile = popoutAccount ? accounts[popoutAccount] : undefined
  const popoutMember =
    (popoutId ? membersById[popoutId] ?? null : null) ??
    (accountPopoutProfile ? accountToMember(accountPopoutProfile, servers) : null)

  const popoutRelationship = (() => {
    if (!popoutMember || popoutMember.username === profile.username) return 'none' as const
    const entry = socialEntry(social, profile.username)
    if (entry.friends.includes(popoutMember.username)) return 'friend' as const
    if (entry.outgoing.includes(popoutMember.username)) return 'outgoing' as const
    if (entry.incoming.includes(popoutMember.username)) return 'incoming' as const
    if (entry.blocked.includes(popoutMember.username)) return 'blocked' as const
    return 'none' as const
  })()

  const popoutFollowing = popoutMember
    ? isFollowing(social, profile.username, popoutMember.username)
    : false
  const popoutFollowCounts = popoutMember
    ? followCounts(social, popoutMember.username)
    : { followers: 0, following: 0 }

  const dmConversations = useMemo<DmConversationSummary[]>(() => {
    if (!profile.userId) return []
    const byUserId = new Map<string, Profile>()
    for (const account of Object.values(accounts)) {
      if (account.userId) byUserId.set(account.userId, account)
    }
    const rows: DmConversationSummary[] = []
    for (const [threadId, list] of Object.entries(messagesByChannel)) {
      if (!threadId.startsWith('dm--') || list.length === 0) continue
      const ids = threadId.slice(4).split('--')
      if (!ids.includes(profile.userId)) continue
      const otherId = ids.find((id) => id !== profile.userId)
      const other = otherId ? byUserId.get(otherId) : undefined
      if (!other || other.username === profile.username) continue
      const last = list[list.length - 1]
      const raw = last.content.startsWith('idb:audio:')
        ? 'Voice message'
        : last.content.startsWith('gif:')
          ? 'Shared GIF'
          : last.content.replace(/\s+/g, ' ').trim()
      rows.push({
        threadId,
        username: other.username,
        displayName: other.displayName || other.username,
        avatar: other.avatar,
        avatarFrame: other.avatarFrame,
        preview: raw.length > 70 ? `${raw.slice(0, 70)}…` : raw,
        time: last.time,
        count: list.length,
        unread: 0,
        sortKey: Number(last.id.replace(/\D/g, '')) || 0,
      })
    }
    return rows.sort((a, b) => b.sortKey - a.sortKey)
  }, [accounts, messagesByChannel, profile.username, profile.userId])

  const messages = messagesByChannel[currentChannel.id] ?? []

  /*
   * Only real activity belongs in the notification pill: someone tagging this
   * account or a role it holds, replying to one of its messages, or reacting
   * to a message it wrote. Everything else stays silent.
   */
  const notificationCount = useMemo(() => {
    const username = profile.username
    if (!username) return 0
    const viewerRoleIds = selfMembership?.roleIds ?? []
    let count = 0
    for (const channel of visibleServerChannels) {
      for (const message of messagesByChannel[channel.id] ?? []) {
        if (message.deleted) continue
        if (isOwnMessage(message, profile)) {
          if ((message.reactions ?? []).some((reaction) => reactionHasOtherUsers(reaction, username))) {
            count += 1
          }
          continue
        }
        const authorUsername =
          membersById[message.authorId]?.username ??
          message.authorId.replace(/^account:/, '')
        const mentioned = messageMentionsViewer({
          message,
          username,
          roles: activeServer.roles,
          viewerRoleIds,
          authorIsManager: isServerManager(activeServer, authorUsername),
        })
        const replied =
          message.replyTo?.author.toLowerCase() === username.toLowerCase()
        if (mentioned || replied) count += 1
      }
    }
    return count
  }, [
    activeServer,
    membersById,
    messagesByChannel,
    profile,
    selfMembership?.roleIds,
    visibleServerChannels,
  ])

  const friendCount = socialEntry(social, profile.username).friends.length
  const selfFollowCounts = followCounts(social, profile.username)

  const dmProfile = dmTarget ? accounts[dmTarget] : undefined
  const dmMember = dmProfile
    ? accountToMember(dmProfile, servers)
    : dmTarget
      ? members.find((member) => member.username === dmTarget)
      : undefined
  const dmThreadId =
    dmProfile && profile.userId ? dmThreadKey(profile.userId, dmProfile.userId) : ''
  const dmMessages = dmThreadId ? messagesByChannel[dmThreadId] ?? [] : []

  const openDirectMessage = (username: string) => {
    if (!username || username === profile.username) return
    setDmTarget(username)
    setPopoutId(null)
    setPopoutAccount(null)
    setSettingsOpen(false)
    setServersOpen(false)
    setServerHubTab(null)
    setServerSettingsOpen(false)
  }

  const sendDirectMessage = (text: string) => {
    if (!dmProfile || !dmThreadId || !text.trim()) return
    if (
      profile.restriction === 'extra-limited' ||
      profile.restriction === 'restricted' ||
      profile.restriction === 'ban'
    ) {
      notify('Direct messages are disabled for this account.')
      return
    }
    const time = new Date().toLocaleTimeString(
      settings.language === 'fr' ? 'fr-FR' : 'en-US',
      { hour: 'numeric', minute: '2-digit' },
    )
    const message: ChatMessage = {
      id: `dm-${Date.now()}`,
      authorId: memberIdFor(profile.username),
      time,
      content: text,
    }
    setMessagesByChannel((prev) => ({
      ...prev,
      [dmThreadId]: [...(prev[dmThreadId] ?? []), message],
    }))
  }

  const deleteDirectMessage = (messageId: string) => {
    if (!dmThreadId) return
    const message = dmMessages.find((entry) => entry.id === messageId)
    if (!message) return
    if (!isOwnMessage(message, profile)) {
      notify('You can only delete your own messages.')
      return
    }
    setMessagesByChannel((prev) => ({
      ...prev,
      [dmThreadId]: (prev[dmThreadId] ?? []).map((entry) =>
        entry.id === messageId
          ? {
              ...entry,
              deleted: true,
              deletedAt: new Date().toISOString(),
              deletedBy: profile.username,
              reactions: undefined,
              pinned: false,
            }
          : entry,
      ),
    }))
    notify('Message deleted')
  }

  /* Every signed-in local account is a real member of the home server. */
  useEffect(() => {
    if (!signedIn) return
    setServers((prev) => {
      const next = ensureBuiltinMembership(prev, profile.username)
      return next === prev ? prev : next
    })
  }, [signedIn, profile.username, setServers])

  /* Strip the generated ADMIN/MEMBER roles older builds added to new servers. */
  useEffect(() => {
    if (!signedIn) return
    setServers((prev) => {
      const next = removeLegacyGeneratedRoles(prev)
      return next === prev ? prev : next
    })
  }, [signedIn, setServers])

  useEffect(() => {
    setChannelSettingsId(null)
  }, [activeServerId])

  /* If the active server is no longer available, fall back to the home server. */
  useEffect(() => {
    if (!signedIn) return
    if (!accessibleServers.some((server) => server.id === activeServerId)) {
      setActiveServerId(BUILTIN_SERVER_ID)
    }
  }, [accessibleServers, activeServerId, signedIn])

  /* Full-app background tint is a DihSeek+ feature. */
  const customBackground = isPremium ? settings.appBackground.trim() : ''
  const customBackgroundStyle = customBackground
    ? customBackgroundPalette(customBackground) ?? {}
    : {}
  const style = {
    '--accent': settings.accent,
    '--accent-rgb': hexToRgbTriplet(settings.accent),
    '--chat-font-size': `${settings.fontSize}px`,
    '--glow-rgb': hexToRgbTriplet(glowColorHex(settings.glowColor, settings.accent)),
    ...customBackgroundStyle,
  } as CSSProperties

  const signIn = (
    name: string,
    guest: boolean,
    password = '',
    code = '',
    create = false,
  ): SignInResult => {
    const displayName = guest ? 'Guest' : name
    const username = guest
      ? 'guest'
      : name.toLowerCase().replace(/\s+/g, '').slice(0, 14)
    const stored = accounts[username]

    if (!guest && create && stored) {
      return {
        ok: false,
        error: 'That username is already taken on this device. Sign in instead.',
      }
    }

    if (!guest && !create && !stored) {
      return {
        ok: false,
        error: 'No account found with that username. Use Create Account to make one.',
      }
    }

    if (!guest && create && password && password.length < 6) {
      return { ok: false, error: 'Use at least 6 characters for the password.' }
    }

    if (!guest && stored?.banned) {
      return {
        ok: false,
        error: stored.banReason
          ? `This account is banned: ${stored.banReason}`
          : 'This account is banned on this device.',
      }
    }

    const accountLimit = localAccountLimit(isPremium)
    if (!guest && !stored && Object.keys(accounts).length >= accountLimit) {
      return {
        ok: false,
        error: isPremium
          ? `This device can keep up to ${accountLimit} local accounts. Remove one before adding another.`
          : `Free accounts keep ${accountLimit} local profiles. DihSeek+ raises the limit to ${LOCAL_ACCOUNT_LIMIT_PLUS}.`,
      }
    }

    if (!guest && stored) {
      if (stored.passwordHash && hashPassword(password) !== stored.passwordHash) {
        return {
          ok: false,
          error: 'This account is protected. Enter its password to continue.',
          needPassword: true,
          needCode: stored.twoFactor,
        }
      }
      if (stored.twoFactor && code.trim() !== stored.twoFactorCode) {
        return {
          ok: false,
          error: 'Enter the 6-digit security code shown in My account.',
          needPassword: Boolean(stored.passwordHash),
          needCode: true,
        }
      }
    }

    const nextProfile: Profile = stored
      ? normalizeProfile(stored, stored.displayName || displayName, username)
      : normalizeProfile(
          {
            ...DEFAULT_PROFILE,
            memberSince: new Date().toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            }),
            passwordHash: password ? hashPassword(password) : '',
          },
          displayName,
          username,
        )
    if (premiumAccount(nextProfile, servers)) nextProfile.premium = true

    ensureGemWallet(username)
    setProfile(nextProfile)
    setAccounts((prev) => ({
      ...prev,
      [profile.username]: profile,
      [username]: nextProfile,
    }))
    usernameRef.current = username
    saveSession(username)
    setSignedIn(true)
    setAddingAccount(false)
    return { ok: true }
  }

  const logout = () => {
    clearSession()
    stopVoiceRoom(false)
    setAccounts((prev) =>
      prev[profile.username] === profile ? prev : { ...prev, [profile.username]: profile },
    )
    setSignedIn(false)
    setAddingAccount(false)
    setSettingsOpen(false)
    setServersOpen(false)
    setServerHubTab(null)
    setServerSettingsOpen(false)
    setPopoutId(null)
    setPopoutAccount(null)
    setDmTarget(null)
    setActiveServerId(BUILTIN_SERVER_ID)
  }

  const addAccount = () => {
    const accountLimit = localAccountLimit(isPremium)
    if (Object.keys(accounts).length >= accountLimit) {
      notify(
        isPremium
          ? `This device can keep up to ${accountLimit} local accounts. Remove one before adding another.`
          : `Free accounts keep ${accountLimit} local profiles. DihSeek+ raises the limit to ${LOCAL_ACCOUNT_LIMIT_PLUS}.`,
      )
      return
    }
    stopVoiceRoom(false)
    setSettingsOpen(false)
    setServersOpen(false)
    setServerHubTab(null)
    setServerSettingsOpen(false)
    setPopoutId(null)
    setPopoutAccount(null)
    setDmTarget(null)
    clearSession()
    setSignedIn(false)
    setAddingAccount(true)
  }

  const switchAccount = (username: string) => {
    const next = accounts[username]
    if (!next) return
    if (next.banned) {
      notify('That account is banned. A developer can lift the ban from Settings → Developer.')
      return
    }
    stopVoiceRoom(false)
    const nextProfile = normalizeProfile(next, next.displayName, username)
    if (premiumAccount(nextProfile, servers)) nextProfile.premium = true
    ensureGemWallet(username)
    setProfile(nextProfile)
    usernameRef.current = username
    saveSession(username)
    setSignedIn(true)
    setSettingsOpen(false)
    setServersOpen(false)
    setServerHubTab(null)
    setServerSettingsOpen(false)
    setPopoutId(null)
    setPopoutAccount(null)
    setDmTarget(null)
    setActiveServerId(BUILTIN_SERVER_ID)
    setSwitchFx({
      username,
      displayName: next.displayName || username,
      avatar: next.avatar,
      frame: next.avatarFrame,
    })
    window.setTimeout(() => setSwitchFx(null), 1200)
    notify(`Switched to @${username}`)
  }

  const removeAccount = (username: string) => {
    if (username === profile.username) {
      notify('Log out or delete the active account instead.')
      return
    }
    setAccounts((prev) => {
      const next = { ...prev }
      delete next[username]
      return next
    })
    setGems((prev) => {
      const key = username.trim().toLowerCase()
      if (prev.balances[key] === undefined && prev.transfers[key] === undefined) return prev
      const balances = { ...prev.balances }
      const transfers = { ...prev.transfers }
      delete balances[key]
      delete transfers[key]
      return { ...prev, balances, transfers }
    })
    setSocial((prev) => purgeAccount(prev, username))
    const { servers: nextServers, removedServerIds } = removeUserFromServers(servers, username)
    setServers(nextServers)
    if (removedServerIds.length > 0) {
      setMessagesByChannel((prev) => {
        const next = { ...prev }
        for (const serverId of removedServerIds) {
          for (const key of Object.keys(next)) {
            if (key.startsWith(`${serverId}--`)) delete next[key]
          }
        }
        return next
      })
    }
    notify(`Local account @${username} removed`)
  }

  /** Developer tools: patch any local account (premium, badges, bans). */
  const developerUpdateAccount = (username: string, patch: Partial<Profile>) => {
    if (!isDeveloper) {
      notify('Developer access is required for that action.')
      return
    }
    const target = accounts[username]
    if (!target) {
      notify(`No local account found for @${username}.`)
      return
    }
    if (username === profile.username && patch.banned) {
      notify('A developer cannot ban the account they are signed in with.')
      return
    }
    setAccounts((prev) => {
      const current = prev[username]
      if (!current) return prev
      return { ...prev, [username]: { ...current, ...patch } }
    })
    if (username === profile.username) {
      setProfile((prev) => ({ ...prev, ...patch }))
    }
  }

  const deleteAccount = async () => {
    if (!window.confirm('Delete this account and every DihSeek file on this device?')) return
    try {
      localStorage.clear()
    } catch {
      /* storage unavailable */
    }
    await clearMediaStore()
    window.location.reload()
  }

  const openSettings = (tab: SettingsTab = 'profile') => {
    setSettingsTab(tab)
    setSettingsOpen(true)
    setPopoutId(null)
    setPopoutAccount(null)
    setDmTarget(null)
    setServersOpen(false)
    setRewardsOpen(false)
  }

  const openRewards = (tab: RewardsTab = 'Advent Calendar') => {
    setRewardsTab(tab)
    setRewardsOpen(true)
    setSettingsOpen(false)
    setServersOpen(false)
    setPopoutId(null)
    setPopoutAccount(null)
  }

  const selectChannel = (channel: Channel) => {
    if (!channelPermission(activeServer, channel, profile.username, 'view')) {
      notify('You do not have permission to view this channel.')
      return
    }
    setActiveChannel(channel)
    setView('community')
    setPopoutId(null)
    setPopoutAccount(null)
    setActivity((prev) => {
      const base = prev.date === todayKey() ? prev : emptyActivity()
      if (base.channels.includes(channel.id)) return base
      return { ...base, channels: [...base.channels, channel.id] }
    })
    if (channel.kind === 'voice') void joinVoiceRoom(channel)
  }

  const openVoiceChat = () => {
    if (!voiceRoom) return
    const server = servers[voiceRoom.serverId]
    const channel = server ? findChannel(server, voiceRoom.channelId) : undefined
    if (!server || !channel) return
    setActiveServerId(server.id)
    setActiveChannel(channel)
    setView('community')
    setPopoutId(null)
    setPopoutAccount(null)
    setVoiceChatOpen((prev) =>
      activeServerId === server.id && currentChannel.id === channel.id ? !prev : true,
    )
  }

  const selectServer = (serverId: string) => {
    const server = servers[serverId]
    if (!server || !memberOf(server, profile.username)) return
    setActiveServerId(serverId)
    const channel =
      serverChannelList(server).find((entry) =>
        channelPermission(server, entry, profile.username, 'view'),
      ) ?? firstChannel(server)
    if (channel) setActiveChannel(channel)
    setView('community')
    setPopoutId(null)
    setPopoutAccount(null)
  }

  const openServerHub = (tab: ServerHubTab) => {
    setServerHubTab(tab)
    setServersOpen(false)
    setPopoutId(null)
    setPopoutAccount(null)
  }

  const handleCreateServer = (input: CreateServerInput) => {
    const server = createServer({ ...input, ownerUsername: profile.username })
    setServers((prev) => ({ ...prev, [server.id]: server }))
    setActiveServerId(server.id)
    const channel = firstChannel(server)
    if (channel) setActiveChannel(channel)
    setView('community')
    setServerHubTab(null)
    notify(`${server.name} created — you are the owner`)
  }

  const handleJoinServer = (code: string): string | null => {
    const result = joinServerByCode(servers, code, profile.username)
    if (result.error) return result.error
    setServers(result.servers)
    if (result.serverId) {
      setActiveServerId(result.serverId)
      const server = result.servers[result.serverId]
      const channel = server ? firstChannel(server) : undefined
      if (channel) setActiveChannel(channel)
    }
    setView('community')
    setServerHubTab(null)
    const joined = result.serverId ? result.servers[result.serverId] : undefined
    notify(
      result.already
        ? `You are already a member of ${joined?.name ?? 'that server'}`
        : `Joined ${joined?.name ?? 'the server'}`,
    )
    return null
  }

  const updateServer = (server: Server) => {
    setServers((prev) => ({ ...prev, [server.id]: server }))
  }

  const deleteServer = (serverId: string) => {
    const server = servers[serverId]
    if (!server || server.builtin || server.ownerUsername !== profile.username) return
    setServers((prev) => {
      const next = { ...prev }
      delete next[serverId]
      return next
    })
    setMessagesByChannel((prev) => {
      const next = { ...prev }
      for (const channel of serverChannelList(server)) delete next[channel.id]
      return next
    })
    setServerSettingsOpen(false)
    setActiveServerId(BUILTIN_SERVER_ID)
    const fallback = firstChannel(servers[BUILTIN_SERVER_ID] ?? DEFAULT_SERVERS[BUILTIN_SERVER_ID])
    if (fallback) setActiveChannel(fallback)
    notify(`${server.name} deleted`)
  }

  const leaveActiveServer = (serverId: string) => {
    const server = servers[serverId]
    if (!server) return
    setServers((prev) => leaveServer(prev, serverId, profile.username))
    setServerSettingsOpen(false)
    setActiveServerId(BUILTIN_SERVER_ID)
    const fallback = firstChannel(servers[BUILTIN_SERVER_ID] ?? DEFAULT_SERVERS[BUILTIN_SERVER_ID])
    if (fallback) setActiveChannel(fallback)
    notify(`You left ${server.name}`)
  }

  const toggleMemberRole = (username: string, roleId: string) => {
    if (!canManageServer(activeServer, profile.username)) return
    const serverMember = memberOf(activeServer, username)
    const role = activeServer.roles.find((entry) => entry.id === roleId)
    if (!serverMember || !role || role.owner) return
    const assigned = serverMember.roleIds.includes(roleId)
    const roleIds = assigned
      ? serverMember.roleIds.filter((id) => id !== roleId)
      : [...serverMember.roleIds, roleId]
    updateServer(assignMemberRoles(activeServer, username, roleIds))
    notify(
      assigned
        ? `Removed ${role.name} from @${username}`
        : `Added ${role.name} to @${username}`,
    )
  }

  const roleEditorTarget = popoutMember?.username
  const popoutServerMember = roleEditorTarget
    ? memberOf(activeServer, roleEditorTarget)
    : undefined
  const popoutRoleEditor =
    view === 'community' &&
    roleEditorTarget &&
    popoutServerMember &&
    canManageServer(activeServer, profile.username)
      ? {
          serverName: activeServer.name,
          roles: activeServer.roles,
          activeRoleIds: popoutServerMember.roleIds,
          targetUsername: roleEditorTarget,
          ownerUsername: activeServer.ownerUsername,
          onToggleRole: (roleId: string) => toggleMemberRole(roleEditorTarget, roleId),
        }
      : undefined

  const sendMessage = (text: string, replyTo?: { author: string; snippet: string }) => {
    if (profile.restriction === 'restricted' || profile.restriction === 'ban') {
      notify('Sending messages is disabled for this account.')
      return
    }
    const time = new Date().toLocaleTimeString(
      settings.language === 'fr' ? 'fr-FR' : 'en-US',
      { hour: 'numeric', minute: '2-digit' },
    )
    const message: ChatMessage = {
      id: `local-${Date.now()}`,
      authorId: memberIdFor(profile.username),
      time: `Today ${time}`,
      content: text,
      ...(replyTo ? { replyTo } : {}),
    }
    setMessagesByChannel((prev) => ({
      ...prev,
      [currentChannel.id]: [...(prev[currentChannel.id] ?? []), message],
    }))
    if (text.trim().length >= 8) {
      setActivity((prev) => {
        const base = prev.date === todayKey() ? prev : emptyActivity()
        return { ...base, messages: base.messages + 1 }
      })
    }
  }

  const toggleReaction = (messageId: string, pick: ReactionPick) => {
    const me = profile.username
    setMessagesByChannel((prev) => {
      const list = prev[currentChannel.id] ?? []
      return {
        ...prev,
        [currentChannel.id]: list.map((message) => {
          if (message.id !== messageId) return message
          const reactions = message.reactions ? [...message.reactions] : []
          const index = reactions.findIndex((reaction) => reaction.emoji === pick.emoji)
          if (index === -1) {
            reactions.push({
              emoji: pick.emoji,
              count: 1,
              mine: true,
              users: [me],
              ...(pick.custom ? { custom: pick.custom } : {}),
            })
          } else {
            const current = reactions[index]
            const tracked = Array.isArray(current.users)
            const users = tracked ? [...(current.users ?? [])] : []
            const alreadyMine = tracked ? users.includes(me) : Boolean(current.mine)
            const count = Math.max(0, current.count + (alreadyMine ? -1 : 1))
            if (count === 0) {
              reactions.splice(index, 1)
            } else {
              const next: (typeof reactions)[number] = {
                ...current,
                count,
                mine: !alreadyMine,
                ...(pick.custom ? { custom: pick.custom } : {}),
              }
              if (alreadyMine) {
                if (tracked) next.users = users.filter((user) => user !== me)
                else delete next.users
              } else {
                next.users = tracked ? [...users, me] : [me]
              }
              reactions[index] = next
            }
          }
          return { ...message, reactions }
        }),
      }
    })
  }

  const togglePin = (messageId: string) => {
    setMessagesByChannel((prev) => {
      const list = prev[currentChannel.id] ?? []
      return {
        ...prev,
        [currentChannel.id]: list.map((message) =>
          message.id === messageId ? { ...message, pinned: !message.pinned } : message,
        ),
      }
    })
  }

  const deleteServerMessage = (messageId: string) => {
    const message = (messagesByChannel[currentChannel.id] ?? []).find(
      (entry) => entry.id === messageId,
    )
    if (!message) return
    const canDelete =
      isOwnMessage(message, profile) ||
      channelPermission(activeServer, currentChannel, profile.username, 'manageMessages')
    if (!canDelete) {
      notify('You do not have permission to delete this message.')
      return
    }
    setMessagesByChannel((prev) => ({
      ...prev,
      [currentChannel.id]: (prev[currentChannel.id] ?? []).map((entry) =>
        entry.id === messageId
          ? {
              ...entry,
              deleted: true,
              deletedAt: new Date().toISOString(),
              deletedBy: profile.username,
              reactions: undefined,
              pinned: false,
            }
          : entry,
      ),
    }))
    notify('Message deleted')
  }

  const requestFriend = (username: string) => {
    const result = sendFriendRequest(social, profile.username, username)
    if (result.error) {
      notify(result.error)
      return
    }
    setSocial(result.store)
    notify(`Friend request sent to @${username}`)
  }

  const dropFriend = (username: string) => {
    setSocial((prev) => removeFriend(prev, profile.username, username))
    notify(`@${username} was removed from your friends`)
  }

  const acceptFriend = (username: string) => {
    setSocial((prev) => acceptFriendRequest(prev, profile.username, username))
    notify(`You and @${username} are now friends`)
  }

  const cancelFriend = (username: string) => {
    setSocial((prev) => cancelFriendRequest(prev, profile.username, username))
    notify(`Friend request to @${username} cancelled`)
  }

  const releaseBlock = (username: string) => {
    setSocial((prev) => unblockUser(prev, profile.username, username))
    notify(`@${username} was unblocked`)
  }

  const toggleFollow = (username: string) => {
    if (username === profile.username) return
    if (isFollowing(social, profile.username, username)) {
      setSocial((prev) => unfollowUser(prev, profile.username, username))
      notify(`You unfollowed @${username}`)
      return
    }
    const result = followUser(social, profile.username, username)
    if (result.error) {
      notify(result.error)
      return
    }
    setSocial(result.store)
    notify(`You are now following @${username}`)
  }

  const toggleMute = useCallback(() => {
    if (!voiceRoom) {
      notify('Join a voice channel to use voice chat. The chat mic records a voice message instead.')
      return
    }
    if (
      voiceChannel &&
      voiceServer &&
      !channelPermission(voiceServer, voiceChannel, profile.username, 'speak')
    ) {
      notify('Your role cannot speak in this voice room.')
      return
    }
    if (!voiceStreamRef.current) {
      setMuteState((prev) => ({ ...prev, muted: true }))
      notify('No microphone is connected — allow mic access, then rejoin the call to speak.')
      return
    }
    const muted = !muteState.muted
    voiceStreamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !muted
    })
    voiceSessionRef.current?.setMuted(muted)
    if (!muted) {
      deafenMutedRef.current = false
      if (muteState.deafened) voiceSessionRef.current?.setDeafened(false)
    }
    setMuteState((prev) => ({ ...prev, muted, deafened: muted ? prev.deafened : false }))
    notify(muted ? 'Microphone muted' : 'Microphone unmuted')
  }, [
    muteState.deafened,
    muteState.muted,
    notify,
    profile.username,
    voiceChannel,
    voiceRoom,
    voiceServer,
  ])

  const toggleDeafen = useCallback(() => {
    if (!voiceRoom) {
      notify('Join a voice channel to use headphones controls.')
      return
    }
    if (!muteState.deafened) {
      /*
       * Discord mutes the microphone when headphones are deafened. Remember
       * whether we did it automatically so undeafening only restores a mic
       * the member had left open.
       */
      const autoMuted = !muteState.muted
      if (autoMuted) {
        deafenMutedRef.current = true
        voiceStreamRef.current?.getAudioTracks().forEach((track) => {
          track.enabled = false
        })
        voiceSessionRef.current?.setMuted(true)
      }
      voiceSessionRef.current?.setDeafened(true)
      setMuteState((prev) => ({ ...prev, muted: autoMuted ? true : prev.muted, deafened: true }))
      notify(autoMuted ? 'Headphones and microphone muted' : 'Headphones muted')
      return
    }
    const restoreMic = deafenMutedRef.current
    deafenMutedRef.current = false
    voiceSessionRef.current?.setDeafened(false)
    if (restoreMic) {
      voiceStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = true
      })
      voiceSessionRef.current?.setMuted(false)
    }
    setMuteState((prev) => ({ ...prev, muted: restoreMic ? false : prev.muted, deafened: false }))
    notify(restoreMic ? 'Headphones and microphone unmuted' : 'Headphones unmuted')
  }, [muteState.deafened, muteState.muted, notify, voiceRoom])

  const stopScreenShare = useCallback(
    (announce = true) => {
      const stream = screenStreamRef.current
      screenStreamRef.current = null
      if (stream) {
        stream.getTracks().forEach((track) => {
          track.onended = null
          track.stop()
        })
      }
      setVoiceScreenStream(null)
      setVoiceSharing(false)
      voiceSessionRef.current?.setScreenStream(null)
      if (announce && stream) notify('Screen share stopped')
    },
    [notify],
  )

  const toggleScreenShare = useCallback(async () => {
    if (!voiceRoom || !voiceChannel || !voiceServer) {
      notify('Join a voice channel to share your screen.')
      return
    }
    if (screenStreamRef.current) {
      stopScreenShare()
      return
    }
    if (!navigator.mediaDevices?.getDisplayMedia) {
      notify('Screen sharing is not available in this browser.')
      return
    }
    if (!channelPermission(voiceServer, voiceChannel, profile.username, 'video')) {
      notify('Your role cannot share video in this voice channel.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      })
      const track = stream.getVideoTracks()[0]
      if (!track) {
        stream.getTracks().forEach((item) => item.stop())
        notify('No screen was selected.')
        return
      }
      screenStreamRef.current = stream
      setVoiceScreenStream(stream)
      setVoiceSharing(true)
      voiceSessionRef.current?.setScreenStream(stream)
      track.onended = () => {
        if (screenStreamRef.current !== stream) return
        stopScreenShare(false)
        notify('Screen share stopped')
      }
      notify('Screen share started')
    } catch (error) {
      if (error instanceof DOMException && error.name === 'NotAllowedError') {
        notify('Screen share canceled.')
      } else {
        notify('Screen sharing could not start.')
      }
    }
  }, [
    notify,
    profile.username,
    stopScreenShare,
    voiceChannel,
    voiceRoom,
    voiceServer,
  ])

  const saveVoiceClip = useCallback(async () => {
    if (recorderRef.current?.state === 'recording') {
      recorderRef.current.stop()
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      const recorder = new MediaRecorder(stream)
      chunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        stream.getTracks().forEach((track) => track.stop())
        recorderRef.current = null
        if (!chunksRef.current.length) return
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `dihseek-clip-${Date.now()}.webm`
        link.click()
        URL.revokeObjectURL(url)
        notify(`Voice clip saved to ${settings.clipsFolder || 'Downloads'}`)
      }
      recorder.start()
      recorderRef.current = recorder
      notify('Recording a voice clip — press the shortcut again to stop')
      window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 15000)
    } catch {
      notify('Microphone access was blocked — allow it to save a clip.')
    }
  }, [notify, settings.clipsFolder])

  /* Global keyboard shortcuts. */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPopoutId(null)
        setPopoutAccount(null)
        setDmTarget(null)
        setServersOpen(false)
        setRewardsOpen(false)
        return
      }
      if (!signedIn) return
      const bindings: [KeybindAction, string][] = [
        ['energySaver', settings.keybinds.energySaver],
        ['openSettings', settings.keybinds.openSettings],
        ['openFriends', settings.keybinds.openFriends],
        ['toggleMute', settings.keybinds.toggleMute],
        ['saveClip', settings.keybinds.saveClip],
      ]
      for (const [action, binding] of bindings) {
        if (!matchesBinding(event, binding)) continue
        event.preventDefault()
        if (action === 'energySaver') {
          setManualEnergy((prev) => {
            notify(prev ? 'Energy saver off' : 'Energy saver on')
            return !prev
          })
        } else if (action === 'openSettings') {
          openSettings('profile')
        } else if (action === 'openFriends') {
          setView('friends')
          setPopoutId(null)
          setPopoutAccount(null)
        } else if (action === 'toggleMute') {
          toggleMute()
        } else if (action === 'saveClip') {
          void saveVoiceClip()
        }
        return
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [
    signedIn,
    settings.keybinds,
    settings.clipsFolder,
    notify,
    saveVoiceClip,
    toggleMute,
  ])

  useEffect(() => {
    if (!signedIn) return
    const timer = window.setInterval(() => {
      setActivity((prev) => {
        const base = prev.date === todayKey() ? prev : emptyActivity()
        return { ...base, minutes: base.minutes + 1 }
      })
    }, 60 * 1000)
    return () => window.clearInterval(timer)
  }, [signedIn, setActivity])

  const dismissUpdateNotice = () => {
    if (!updateRelease) return
    if (updateRelease.preview) {
      setUpdateRelease(null)
      return
    }
    setDismissedUpdates((prev) =>
      prev.includes(updateRelease.version) ? prev : [...prev, updateRelease.version],
    )
  }

  const updateBridge = window.dihseekDesktop?.updates

  const updateNotice =
    updateRelease && !dismissedUpdates.includes(updateRelease.version) ? (
      <UpdateNotice
        release={updateRelease}
        status={desktopUpdate}
        desktop={Boolean(updateBridge) && desktopUpdate?.state !== 'disabled'}
        raised={Boolean(voiceRoom)}
        onDownload={() => void updateBridge?.download()}
        onInstall={() => void updateBridge?.install()}
        onDismiss={dismissUpdateNotice}
      />
    ) : null

  if (!signedIn) {
    return (
      <LoginScreen
        onSignIn={signIn}
        addingAccount={addingAccount}
        onCancel={addingAccount ? () => setAddingAccount(false) : undefined}
        reduceMotion={settings.reduceMotion}
        hasAccounts={Object.keys(accounts).some((key) => key !== 'guest')}
      />
    )
  }

  return (
    <div
      className={`app theme-${settings.theme} accent-${settings.accentMode} ${
        customBackground ? 'has-custom-bg' : ''
      } ${settings.reduceMotion ? 'reduce-motion' : ''} ${
        energyActive ? 'energy-saving' : ''
      } ${
        settings.privacy.streamerMode ? 'streamer-mode' : ''
      } ${settings.wallpaper.preset !== 'none' ? 'has-wallpaper' : ''} ${
        settings.chat.compactMode ? 'chat-compact' : ''
      } ${
        settings.glowCards && !settings.reduceMotion && !energyActive ? 'glow-cards' : ''
      }`}
      style={style}
    >
      <Wallpaper settings={settings.wallpaper} reduceMotion={settings.reduceMotion || energyActive} />
      <Snowfall
        className="ambient-snow"
        count={20}
        seed={719}
        minSize={1.3}
        maxSize={3.6}
        minOpacity={0.14}
        maxOpacity={0.45}
        bank
      />

      <div className="app-shell">
        <TitleBar />

        <TopBar
          view={view}
          onView={(next) => {
            setView(next)
            setPopoutId(null)
            setPopoutAccount(null)
          }}
          profile={profile}
          selfMember={selfMember}
          server={activeServer}
          notificationCount={notificationCount}
          onOpenSettings={() => openSettings('profile')}
          onOpenServerMenu={() => setServersOpen((prev) => !prev)}
          onOpenSelf={() => setPopoutId(selfMember.id)}
          onOpenRewards={() => openRewards('Advent Calendar')}
          onOpenShop={() => openRewards('Frame shop')}
          onNotify={notify}
        />

        {view === 'community' &&
          settings.social.showFriendsInCommunity &&
          friendCount > 0 && (
            <button
              type="button"
              className="friend-hint-strip"
              onClick={() => setView('friends')}
            >
              <span className="friend-hint-dot" />
              <strong>{friendCount} friend{friendCount === 1 ? '' : 's'}</strong> saved on this device
              <span className="friend-hint-action">Open Friends →</span>
            </button>
          )}

        <div className="app-body">
          {view === 'community' && (
            <>
              <ServerRail
                servers={accessibleServers}
                activeServerId={activeServer.id}
                onSelectServer={selectServer}
                onDiscover={() => openServerHub('discover')}
                onCreateOrJoin={() => openServerHub('create')}
              />

              <ChannelSidebar
                server={activeServer}
                profile={profile}
                selfRole={selfRole}
                activeChannel={currentChannel.id}
                onSelectChannel={selectChannel}
                onOpenServers={() => setServersOpen((prev) => !prev)}
                muted={muteState.muted}
                deafened={muteState.deafened}
                onToggleMute={toggleMute}
                onToggleDeafen={toggleDeafen}
                voiceChannel={voiceChannel}
                voiceServerId={voiceServer?.id}
                voiceParticipants={voiceParticipants}
                voiceStartedAt={voiceStartedAt}
                voiceLevel={voiceLevel}
                onLeaveVoice={() => stopVoiceRoom()}
                canManage={canManageServer(activeServer, profile.username)}
                onOpenChannelSettings={(channel) => setChannelSettingsId(channel.id)}
              />

              {currentPermissions.view ? (
                <ChatView
                  channel={currentChannel}
                  messages={messages}
                  membersById={membersById}
                  onOpenMember={(id) => setPopoutId(id)}
                  onSend={sendMessage}
                  onToggleReaction={toggleReaction}
                  onTogglePin={togglePin}
                  onDeleteMessage={deleteServerMessage}
                  canDeleteAny={currentPermissions.manageMessages}
                  canReact={currentPermissions.addReactions}
                  canPin={currentPermissions.pinMessages}
                  canSendVoiceMessages={currentPermissions.sendVoiceMessages}
                  onNotify={notify}
                  onToggleMembers={() => setMembersOpen((prev) => !prev)}
                  membersOpen={membersOpen}
                  chat={settings.chat}
                  fontSize={settings.fontSize}
                  language={settings.language}
                  serverGifs={activeServer.gifs ?? []}
                  serverEmojis={activeServer.emojis ?? []}
                  serverSounds={activeServer.sounds ?? []}
                  selfMember={selfMember}
                  voiceConnected={Boolean(
                    activeCallChannel && activeCallChannel.id === currentChannel.id,
                  )}
                  voiceMuted={muteState.muted}
                  voiceMicAvailable={voiceMicAvailable}
                  voiceConnecting={voiceConnecting}
                  voiceLevel={voiceLevel}
                  voiceDeafened={muteState.deafened}
                  voiceParticipants={voiceParticipants}
                  voiceSharing={voiceSharing}
                  voiceChatOpen={voiceChatOpen}
                  onJoinVoice={() => void joinVoiceRoom(currentChannel)}
                  onLeaveVoice={() => stopVoiceRoom()}
                  onToggleVoiceMute={toggleMute}
                  onToggleVoiceDeafen={toggleDeafen}
                  onToggleVoiceScreenShare={() => void toggleScreenShare()}
                  onToggleVoiceChat={openVoiceChat}
                  canShareScreen={channelPermission(
                    activeServer,
                    currentChannel,
                    profile.username,
                    'video',
                  )}
                  channels={visibleServerChannels}
                  onNavigateChannel={selectChannel}
                  serverRoles={activeServer.roles}
                  serverOwner={activeServer.ownerUsername}
                  selfServerRoleIds={selfMembership?.roleIds ?? []}
                  canSend={currentPermissions.send}
                  canAttach={currentPermissions.attach}
                  canConnectVoice={currentPermissions.connect}
                  canSpeak={canSpeakInCall}
                />
              ) : (
                <div className="channel-access-note" role="status">
                  <span className="channel-access-icon">
                    <Icon name="lock" size={20} />
                  </span>
                  <strong>This channel is private</strong>
                  <span>
                    Your role does not have permission to view this channel. Ask a server
                    manager for access.
                  </span>
                </div>
              )}
              {membersOpen &&
                !(currentChannel.kind === 'voice' && voiceChatOpen) && (
                <MemberList
                  members={members}
                  roles={activeServer.roles}
                  onOpenMember={(id) => setPopoutId(id)}
                />
              )}
            </>
          )}
          {view === 'friends' && (
            <FriendsView
              members={members}
              accounts={accounts}
              social={social}
              setSocial={setSocial}
              servers={accessibleServers}
              dmConversations={dmConversations}
              voiceSeconds={voiceSeconds}
              reduceMotion={settings.reduceMotion || energyActive}
              onOpenDm={openDirectMessage}
              onOpenAccount={(username) => {
                setPopoutAccount(username)
                setPopoutId(null)
              }}
              onNotify={notify}
            />
          )}
          {view === 'teammates' && (
            <TeammatesView
              members={members}
              accounts={accounts}
              reduceMotion={settings.reduceMotion || energyActive}
              onOpenAccount={(username) => {
                setPopoutAccount(username)
                setPopoutId(null)
              }}
              onNotify={notify}
            />
          )}
        </div>
      </div>

      {popoutMember && (
        <ProfileCard
          member={popoutMember}
          devMode={settings.devMode}
          onClose={() => {
            setPopoutId(null)
            setPopoutAccount(null)
          }}
          onEdit={() => openSettings('profile')}
          onNotify={notify}
          onMessage={openDirectMessage}
          onFriendRequest={requestFriend}
          onRemoveFriend={dropFriend}
          onAcceptFriend={acceptFriend}
          onCancelFriend={cancelFriend}
          onUnblock={releaseBlock}
          friendState={popoutRelationship}
          followState={popoutFollowing}
          followerCount={popoutFollowCounts.followers}
          followingCount={popoutFollowCounts.following}
          onToggleFollow={toggleFollow}
          roleEditor={popoutRoleEditor}
        />
      )}

      {dmMember && dmProfile && (
        <DirectMessageModal
          self={selfMember}
          target={dmMember}
          messages={dmMessages}
          onSend={sendDirectMessage}
          onDeleteMessage={deleteDirectMessage}
          onClose={() => setDmTarget(null)}
          onNotify={notify}
        />
      )}

      {serversOpen && (
        <ServerMenu
          servers={accessibleServers}
          activeServerId={activeServer.id}
          canManage={canManageServer(activeServer, profile.username)}
          canLeave={
            !activeServer.builtin &&
            activeServer.ownerUsername !== profile.username &&
            activeServer.members.some((member) => member.username === profile.username)
          }
          onSelectServer={selectServer}
          onOpenSettings={() => setServerSettingsOpen(true)}
          onLeave={() => leaveActiveServer(activeServer.id)}
          onDiscover={() => openServerHub('discover')}
          onCreate={() => openServerHub('create')}
          onJoin={() => openServerHub('join')}
          onClose={() => setServersOpen(false)}
        />
      )}

      {serverHubTab && (
        <ServerHubModal
          initialTab={serverHubTab}
          canJoinLocalServers={Boolean(profile.username)}
          onCreate={handleCreateServer}
          onJoin={handleJoinServer}
          onClose={() => setServerHubTab(null)}
          onNotify={notify}
        />
      )}

      {serverSettingsOpen && canManageServer(activeServer, profile.username) && (
        <ServerSettingsModal
          server={activeServer}
          accounts={accounts}
          currentUsername={profile.username}
          onUpdate={updateServer}
          onDelete={deleteServer}
          onLeave={leaveActiveServer}
          onClose={() => setServerSettingsOpen(false)}
          onNotify={notify}
        />
      )}

      {channelSettingsId &&
        (() => {
          const channel = findChannel(activeServer, channelSettingsId)
          if (!channel) return null
          return (
            <ChannelSettingsModal
              server={activeServer}
              channel={channel}
              canManageOverview={channelPermission(
                activeServer,
                channel,
                profile.username,
                'manageChannel',
              )}
              canManagePermissions={channelPermission(
                activeServer,
                channel,
                profile.username,
                'managePermissions',
              )}
              onUpdate={updateServer}
              onClose={() => setChannelSettingsId(null)}
              onNotify={notify}
            />
          )
        })()}

      {rewardsOpen && (
        <RewardsModal
          initialTab={rewardsTab}
          activity={activity}
          profile={profile}
          setProfile={setProfile}
          settings={settings}
          setSettings={setSettings}
          rewards={rewards}
          setRewards={setRewards}
          gems={selfGems}
          setGems={updateSelfGems}
          isPremium={isPremium}
          accounts={accounts}
          gemTransferUsed={selfGemsSentToday}
          gemTransferLimit={DAILY_GEM_TRANSFER_LIMIT}
          onTransferGems={transferGems}
          selfMember={selfMember}
          onClose={() => setRewardsOpen(false)}
          onNotify={notify}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          profile={profile}
          setProfile={setProfile}
          settings={settings}
          setSettings={setSettings}
          accounts={accounts}
          rewards={rewards}
          gemBalances={gems.balances}
          serverRoles={selfMember.serverRoles ?? []}
          serverTags={serverTagsFor(servers, profile.username)}
          isFounder={isFounder}
          isPremium={isPremium}
          isDeveloper={isDeveloper}
          badgeStatus={badgeStatus}
          followerCount={selfFollowCounts.followers}
          followingCount={selfFollowCounts.following}
          initialTab={settingsTab}
          onSwitchAccount={switchAccount}
          onAddAccount={addAccount}
          onRemoveAccount={removeAccount}
          onDeveloperUpdate={developerUpdateAccount}
          onDeveloperGrantGems={developerGrantGems}
          onLogout={logout}
          onDeleteAccount={deleteAccount}
          onOpenRewards={() => openRewards('Daily missions')}
          onOpenFrameShop={() => openRewards('Frame shop')}
          onClose={() => setSettingsOpen(false)}
          onNotify={notify}
        />
      )}

      {switchFx && (
        <div className="account-switch-overlay" role="status" aria-live="polite">
          <div className="account-switch-card">
            <span className="account-switch-ring" aria-hidden="true">
              <Avatar
                name={switchFx.displayName}
                src={switchFx.avatar || undefined}
                size={64}
                isSelf
                frame={switchFx.frame}
              />
            </span>
            <span className="account-switch-eyebrow">SWITCHING ACCOUNT</span>
            <strong>{switchFx.displayName}</strong>
            <span className="account-switch-handle">@{switchFx.username}</span>
            <span className="account-switch-bar" aria-hidden="true">
              <span />
            </span>
          </div>
        </div>
      )}

      {updateNotice}

      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <div className="toast" key={toast.id}>
            <span className="toast-dot" />
            {toast.text}
          </div>
        ))}
      </div>

      <div
        className="dev-overlay"
        title={`DihSeek development build · v${APP_VERSION}`}
      >
        <span className="dev-overlay-dot" aria-hidden="true" />
        <span>DEV</span>
        {settings.devMode && (
          <span className="dev-overlay-detail">
            v{APP_VERSION} · {members.length} member · {settings.language.toUpperCase()} ·{' '}
            {profile.username}
          </span>
        )}
      </div>
    </div>
  )
}
