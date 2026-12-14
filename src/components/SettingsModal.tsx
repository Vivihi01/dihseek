import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import {
  ACCOUNT_RESTRICTIONS,
  APP_VERSION,
  AVATAR_FRAMES,
  BANNER_PRESETS,
  CONNECTED_SERVICES,
  DEFAULT_PROFILE,
  DEFAULT_SETTINGS,
  FONT_OPTIONS,
  GAME_CATALOG,
  GLOW_COLORS,
  LOCAL_ACCOUNT_LIMIT_PLUS,
  PROFILE_BADGES,
  PROFILE_LINK,
  STATUS_LABEL,
  SUPPORT_EMAIL,
  WALLPAPER_PRESETS,
  WEBSITE_URL,
  accountRestriction,
  customBadgeImage,
  fontStack,
  formatUserId,
  glowColorHex,
  localAccountLimit,
  profileBackdropCss,
} from '../data'
import { copyText as writeClipboard } from '../clipboard'
import { isVideoSrc, mediaHint, prepareMedia, readFileAsDataUrl } from '../media'
import { clearMediaStore, useMediaSrc } from '../mediaStore'
import { useMotionClose } from '../motion'
import type { RewardsState } from '../rewards'
import { STARTING_GEMS } from '../gems'
import { generateSecurityCode, hashPassword, keybindFromEvent } from '../security'
import { visibleServerTags } from '../servers'
import type {
  AccountRestriction,
  AppSettings,
  AvatarFrameId,
  KeybindAction,
  MemberServerRole,
  MemberServerTag,
  Profile,
  ProfileCustomBadge,
  StatusId,
} from '../types'
import { BadgeMark } from './BadgeMark'
import { Icon, type IconName } from './Icon'
import { LogoMark } from './Logo'
import { ServerTagBadge } from './ServerTagBadge'
import { Avatar, BannerVideo, NameText } from './ui'
import { WallpaperArt } from './Wallpaper'

export type SettingsTab =
  | 'profile'
  | 'plus'
  | 'account'
  | 'accounts'
  | 'profile-card'
  | 'privacy'
  | 'warnings'
  | 'voice'
  | 'appearance'
  | 'keybinds'
  | 'developer'
  | 'admin'
  | 'info'

const NAV_GROUPS: {
  label: string
  items: { id: SettingsTab; label: string; icon: IconName; dot?: boolean }[]
}[] = [
  {
    label: 'USER ACCOUNT',
    items: [
      { id: 'profile', label: 'Profile', icon: 'user', dot: true },
      { id: 'plus', label: 'DihSeek+', icon: 'crown' },
      { id: 'account', label: 'My account', icon: 'key' },
      { id: 'accounts', label: 'Accounts', icon: 'users' },
      { id: 'profile-card', label: 'Profile card', icon: 'copy' },
    ],
  },
  {
    label: 'PRIVACY',
    items: [
      { id: 'privacy', label: 'Privacy', icon: 'shieldCheck' },
      { id: 'warnings', label: 'Warnings', icon: 'warning' },
    ],
  },
  {
    label: 'APP SETTINGS',
    items: [
      { id: 'voice', label: 'Voice & Video', icon: 'volume' },
      { id: 'appearance', label: 'Appearance', icon: 'palette' },
      { id: 'keybinds', label: 'Keyboard shortcuts', icon: 'keyboard' },
    ],
  },
  {
    label: 'DEVELOPER',
    items: [
      { id: 'admin', label: 'Admin panel', icon: 'shield' },
      { id: 'developer', label: 'Developer', icon: 'code' },
    ],
  },
]

const STATUS_OPTIONS: StatusId[] = ['online', 'idle', 'dnd', 'offline']

const ACCENTS = ['#4e5058', '#80848e', '#b5bac1', '#ffffff', '#dc2626', '#ff4d5e']

const BACKGROUND_PRESETS = [
  { color: '#5865f2', label: 'Blurple' },
  { color: '#1f6feb', label: 'Ocean' },
  { color: '#7c3aed', label: 'Violet' },
  { color: '#db2777', label: 'Magenta' },
  { color: '#dc2626', label: 'Crimson' },
  { color: '#059669', label: 'Emerald' },
]

const KEYBIND_ROWS: { action: KeybindAction; label: string; hint: string }[] = [
  { action: 'energySaver', label: 'Toggle energy saver', hint: 'Pauses animations and saves battery.' },
  { action: 'openSettings', label: 'Open user settings', hint: 'Opens this window on the Profile tab.' },
  { action: 'openFriends', label: 'Open Friends', hint: 'Jumps from any channel to the Friends view.' },
  { action: 'toggleMute', label: 'Toggle microphone mute', hint: 'Mutes or unmutes your mic indicator.' },
  { action: 'saveClip', label: 'Save a voice clip', hint: 'Records up to 15 seconds to your downloads folder.' },
]

const THEMES = [
  {
    id: 'discord' as const,
    label: 'Discord',
    hint: 'Neutral gray surfaces with white text. The new default.',
    premium: false,
  },
  {
    id: 'crimson' as const,
    label: 'Crimson',
    hint: 'The original red-accented DihSeek look, kept as a theme.',
    premium: true,
  },
  {
    id: 'dark' as const,
    label: 'Obsidian',
    hint: 'Pure black surfaces with crisp highlights.',
    premium: false,
  },
  {
    id: 'gray' as const,
    label: 'Graphite',
    hint: 'Soft charcoal panels for long sessions.',
    premium: false,
  },
  {
    id: 'glass' as const,
    label: 'Glass',
    hint: 'Frosted translucent panels with soft light and blur.',
    premium: false,
  },
]

const DEFAULT_THEMES = THEMES.filter((theme) => !theme.premium)
const PREMIUM_THEMES = THEMES.filter((theme) => theme.premium)

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function storageFootprint(): string {
  let bytes = 0
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key) continue
      bytes += key.length + (localStorage.getItem(key)?.length ?? 0)
    }
  } catch {
    return 'unavailable'
  }
  return formatBytes(bytes)
}

function deviceName(device: MediaDeviceInfo, index: number, kind: string): string {
  if (device.label) return device.label
  return `${kind} ${index + 1}`
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`switch ${checked ? 'is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-knob" />
    </button>
  )
}

function SettingsRow({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="settings-row">
      <div className="settings-row-text">
        <strong>{title}</strong>
        {hint && <span>{hint}</span>}
      </div>
      <div className="settings-row-control">{children}</div>
    </div>
  )
}

function SectionHead({
  title,
  hint,
  action,
}: {
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="editor-section-head">
      <div>
        <h3>{title}</h3>
        {hint && <p>{hint}</p>}
      </div>
      {action}
    </div>
  )
}

export function SettingsModal({
  profile,
  setProfile,
  settings,
  setSettings,
  accounts,
  rewards,
  gemBalances,
  serverRoles,
  serverTags,
  isFounder,
  isPremium = false,
  isDeveloper = false,
  badgeStatus = {},
  followerCount = 0,
  followingCount = 0,
  initialTab = 'profile',
  onClose,
  onNotify,
  onSwitchAccount,
  onAddAccount,
  onRemoveAccount,
  onLogout,
  onDeleteAccount,
  onOpenRewards,
  onOpenFrameShop,
  onDeveloperUpdate,
  onDeveloperGrantGems,
}: {
  profile: Profile
  setProfile: Dispatch<SetStateAction<Profile>>
  settings: AppSettings
  setSettings: Dispatch<SetStateAction<AppSettings>>
  accounts: Record<string, Profile>
  rewards: RewardsState
  gemBalances: Record<string, number>
  serverRoles: MemberServerRole[]
  serverTags: MemberServerTag[]
  isFounder: boolean
  isPremium?: boolean
  isDeveloper?: boolean
  badgeStatus?: Record<string, { earned: boolean; requirement: string }>
  followerCount?: number
  followingCount?: number
  initialTab?: SettingsTab
  onClose: () => void
  onNotify: (text: string) => void
  onSwitchAccount: (username: string) => void
  onAddAccount: () => void
  onRemoveAccount: (username: string) => void
  onLogout: () => void
  onDeleteAccount: () => void
  onOpenRewards: () => void
  onOpenFrameShop: () => void
  onDeveloperUpdate: (username: string, patch: Partial<Profile>) => void
  onDeveloperGrantGems: (username: string, amount: number) => void
}) {
  const [tab, setTab] = useState<SettingsTab>(initialTab)
  const [editingProfile, setEditingProfile] = useState(false)
  const [themePreviewOpen, setThemePreviewOpen] = useState(false)
  const { closing, requestClose } = useMotionClose(onClose)
  const bannerInput = useRef<HTMLInputElement>(null)
  const avatarInput = useRef<HTMLInputElement>(null)
  const wallpaperInput = useRef<HTMLInputElement>(null)
  const badgeLogoInput = useRef<HTMLInputElement>(null)
  const fontInput = useRef<HTMLInputElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const videoPreviewRef = useRef<HTMLVideoElement>(null)
  const devQueryInput = useRef<HTMLInputElement>(null)

  const [wallpaperUrl, setWallpaperUrl] = useState(
    settings.wallpaper.preset === 'custom' ? settings.wallpaper.customUrl : '',
  )
  const [emailDraft, setEmailDraft] = useState(profile.email)
  const [passwordDraft, setPasswordDraft] = useState({ current: '', next: '', confirm: '' })
  const [showCode, setShowCode] = useState(false)
  const [connectingService, setConnectingService] = useState<string | null>(null)
  const [serviceHandle, setServiceHandle] = useState('')
  const [keyCapture, setKeyCapture] = useState<KeybindAction | null>(null)
  const [devQuery, setDevQuery] = useState('')
  const [devTarget, setDevTarget] = useState<string | null>(null)
  const [devRestriction, setDevRestriction] = useState<AccountRestriction>('none')
  const [devRestrictionReason, setDevRestrictionReason] = useState('')
  const [devGemAmount, setDevGemAmount] = useState('')

  const [audioInputs, setAudioInputs] = useState<MediaDeviceInfo[]>([])
  const [audioOutputs, setAudioOutputs] = useState<MediaDeviceInfo[]>([])
  const [videoInputs, setVideoInputs] = useState<MediaDeviceInfo[]>([])
  const [deviceError, setDeviceError] = useState('')
  const [micTesting, setMicTesting] = useState(false)
  const [micLevel, setMicLevel] = useState(0)
  const [cameraTesting, setCameraTesting] = useState(false)

  const avatarSrc = useMediaSrc(profile.avatar || undefined)
  const bannerSrc = useMediaSrc(profile.banner || undefined)
  const visibleTags = visibleServerTags(serverTags, profile.serverTag)
  const profileBadges = PROFILE_BADGES.filter(
    (badge) =>
      (profile.badges ?? []).includes(badge.id) && (!badge.premiumOnly || isPremium),
  )
  const earnedBadgeCount = PROFILE_BADGES.filter(
    (badge) => badgeStatus[badge.id]?.earned,
  ).length
  const earnedBadges = PROFILE_BADGES.filter((badge) => badgeStatus[badge.id]?.earned)
  const canManageBadges =
    isDeveloper ||
    isFounder ||
    serverRoles.some(
      ({ role }) =>
        Boolean(role.manage || role.permissions?.administrator) ||
        /(?:^|\b)(admin|moderator|mod)(?:\b|$)/i.test(role.name),
    )
  const accountCap = localAccountLimit(isPremium)
  const accountCount = Object.keys(accounts).length
  const accountLimitReached = accountCount >= accountCap
  const customBadge = isPremium ? profile.customBadge : undefined
  const customBadgeActive = Boolean(
    customBadge?.enabled && customBadge.label.trim(),
  )
  const wallpaperSrc = useMediaSrc(
    settings.wallpaper.preset === 'custom' ? settings.wallpaper.customUrl : undefined,
  )
  const ownedFrameIds = new Set<AvatarFrameId>([
    'none',
    ...rewards.frames,
    profile.avatarFrame,
  ])
  const ownedFrameCount = AVATAR_FRAMES.filter(
    (frame) => frame.id !== 'none' && ownedFrameIds.has(frame.id),
  ).length
  const equippedFrame = AVATAR_FRAMES.find((frame) => frame.id === profile.avatarFrame)

  useEffect(() => {
    setEmailDraft(profile.email)
  }, [profile.email])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !keyCapture) requestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [requestClose, keyCapture])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [tab])

  useEffect(() => {
    if (!keyCapture) return
    const onKey = (event: KeyboardEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      if (event.key === 'Escape') {
        setKeyCapture(null)
        return
      }
      const binding = keybindFromEvent(event)
      if (!binding) return
      const conflict = (Object.entries(settings.keybinds) as [KeybindAction, string][]).find(
        ([action, value]) => action !== keyCapture && value === binding,
      )
      if (conflict) {
        const conflictLabel = KEYBIND_ROWS.find((row) => row.action === conflict[0])?.label
        onNotify(`${binding} is already used by “${conflictLabel ?? conflict[0]}”.`)
        return
      }
      setSettings((prev) => ({
        ...prev,
        keybinds: { ...prev.keybinds, [keyCapture]: binding },
      }))
      onNotify(`Shortcut updated to ${binding}`)
      setKeyCapture(null)
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [keyCapture, onNotify, setSettings, settings.keybinds])

  const refreshDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) {
      setDeviceError('This browser does not expose media devices.')
      return
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      setAudioInputs(devices.filter((device) => device.kind === 'audioinput'))
      setAudioOutputs(devices.filter((device) => device.kind === 'audiooutput'))
      setVideoInputs(devices.filter((device) => device.kind === 'videoinput'))
      setDeviceError('')
    } catch {
      setDeviceError('Could not list media devices.')
    }
  }

  useEffect(() => {
    void refreshDevices()
    const media = navigator.mediaDevices
    if (!media?.addEventListener) return
    media.addEventListener('devicechange', refreshDevices)
    return () => media.removeEventListener('devicechange', refreshDevices)
  }, [])

  const requestDevices = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Microphone access is unavailable in this browser.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      await refreshDevices()
      onNotify('Devices unlocked — labels are now visible')
    } catch {
      setDeviceError('Microphone permission was blocked. Allow it and try again.')
      onNotify('Microphone permission was blocked')
    }
  }

  /* Live mic meter while testing. */
  useEffect(() => {
    if (!micTesting) return
    if (!navigator.mediaDevices?.getUserMedia) {
      setDeviceError('Microphone access is unavailable in this browser.')
      setMicTesting(false)
      return
    }
    let cancelled = false
    let stream: MediaStream | null = null
    let context: AudioContext | null = null
    let frame = 0
    const start = async () => {
      try {
        const deviceId = settings.voice.inputDevice
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            deviceId: deviceId && deviceId !== 'default' ? { exact: deviceId } : undefined,
            echoCancellation: settings.voice.echoCancellation,
            noiseSuppression: settings.voice.noiseSuppression,
            autoGainControl: settings.voice.autoSensitivity,
          },
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        await refreshDevices()
        context = new AudioContext()
        const source = context.createMediaStreamSource(stream)
        const gain = context.createGain()
        gain.gain.value = settings.voice.inputVolume / 100
        const analyser = context.createAnalyser()
        analyser.fftSize = 512
        source.connect(gain)
        gain.connect(analyser)
        const data = new Uint8Array(analyser.frequencyBinCount)
        const tick = () => {
          analyser.getByteFrequencyData(data)
          let sum = 0
          for (const value of data) sum += value
          const average = sum / data.length
          setMicLevel(Math.min(100, Math.round((average / 120) * 100)))
          frame = requestAnimationFrame(tick)
        }
        tick()
        setDeviceError('')
      } catch {
        if (!cancelled) {
          setDeviceError('Could not start the microphone test. Check permissions and the selected device.')
          setMicTesting(false)
        }
      }
    }
    void start()
    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => track.stop())
      void context?.close().catch(() => undefined)
      setMicLevel(0)
    }
  }, [
    micTesting,
    settings.voice.inputDevice,
    settings.voice.inputVolume,
    settings.voice.echoCancellation,
    settings.voice.noiseSuppression,
    settings.voice.autoSensitivity,
  ])

  /* Camera preview. */
  useEffect(() => {
    if (!cameraTesting) return
    let stream: MediaStream | null = null
    let cancelled = false
    const start = async () => {
      try {
        const deviceId = settings.voice.cameraDevice
        stream = await navigator.mediaDevices.getUserMedia({
          video: deviceId && deviceId !== 'default' ? { deviceId: { exact: deviceId } } : true,
        })
        if (cancelled) return
        if (videoPreviewRef.current) {
          videoPreviewRef.current.srcObject = stream
          await videoPreviewRef.current.play().catch(() => undefined)
        }
        await refreshDevices()
      } catch {
        if (!cancelled) {
          onNotify('Could not start the camera. Check permissions.')
          setCameraTesting(false)
        }
      }
    }
    void start()
    return () => {
      cancelled = true
      stream?.getTracks().forEach((track) => track.stop())
      if (videoPreviewRef.current) videoPreviewRef.current.srcObject = null
    }
  }, [cameraTesting, settings.voice.cameraDevice, onNotify])

  const testSpeakers = async () => {
    try {
      const context = new AudioContext()
      const oscillator = context.createOscillator()
      const gain = context.createGain()
      oscillator.type = 'sine'
      oscillator.frequency.value = 520
      gain.gain.value = (settings.voice.outputVolume / 100) * 0.08
      oscillator.connect(gain)
      gain.connect(context.destination)
      oscillator.start()
      oscillator.stop(context.currentTime + 0.4)
      await context.close()
      onNotify('Speaker test played')
    } catch {
      onNotify('Could not play the speaker test.')
    }
  }

  const setWallpaper = (patch: Partial<AppSettings['wallpaper']>) => {
    setSettings((prev) => ({ ...prev, wallpaper: { ...prev.wallpaper, ...patch } }))
  }

  const updateProfile = (patch: Partial<Profile>) => {
    setProfile((prev) => ({ ...prev, ...patch }))
  }

  const updateName = (patch: Partial<Profile['nameStyle']>) => {
    setProfile((prev) => ({ ...prev, nameStyle: { ...prev.nameStyle, ...patch } }))
  }

  const updateBackdrop = (patch: Partial<Profile['profileBackdrop']>) => {
    setProfile((prev) => ({
      ...prev,
      profileBackdrop: { ...prev.profileBackdrop, ...patch },
    }))
  }

  const updateCustomBadge = (patch: Partial<ProfileCustomBadge>) => {
    setProfile((prev) => ({
      ...prev,
      customBadge: {
        enabled: false,
        label: 'DIHSEEK+',
        glyph: '✦',
        color: '#f5c451',
        logo: '',
        description: 'A custom badge made by this DihSeek+ member.',
        ...prev.customBadge,
        ...patch,
      },
    }))
  }

  const handleMedia = async (
    event: ChangeEvent<HTMLInputElement>,
    kind: 'banner' | 'avatar' | 'wallpaper',
  ) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const animated =
      file.type.startsWith('video/') ||
      ['image/gif', 'image/apng', 'image/webp'].includes(file.type)
    if (kind === 'avatar' && animated && !isPremium) {
      onNotify('Animated profile pictures are a DihSeek+ feature.')
      return
    }
    try {
      const ref = await prepareMedia(file, kind)
      if (kind === 'banner') {
        updateProfile({ banner: ref })
        onNotify('Banner updated')
      } else if (kind === 'avatar') {
        updateProfile({ avatar: ref })
        onNotify('Avatar updated')
      } else {
        setSettings((prev) => ({
          ...prev,
          wallpaper: { ...prev.wallpaper, preset: 'custom', customUrl: ref },
        }))
        setWallpaperUrl(ref)
        onNotify('Wallpaper applied')
      }
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that file.')
    }
  }

  const handleBadgeLogo = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!isPremium) {
      onNotify('Custom badge logos are part of DihSeek+.')
      return
    }
    try {
      const ref = await prepareMedia(file, 'avatar')
      updateCustomBadge({ logo: ref })
      onNotify('Badge logo ready')
    } catch (error) {
      onNotify(error instanceof Error ? error.message : 'Could not read that image.')
    }
  }

  const handleFont = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    const valid =
      /\.(ttf|otf|woff2?|ttc)$/i.test(file.name) ||
      ['font/ttf', 'font/otf', 'font/woff', 'font/woff2'].includes(file.type)
    if (!valid) {
      onNotify('Choose a TTF, OTF, WOFF or WOFF2 font file.')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify('Font files must stay under 2 MB.')
      return
    }
    try {
      const data = await readFileAsDataUrl(file)
      setProfile((prev) => ({
        ...prev,
        customFontName: file.name.replace(/\.[^.]+$/, ''),
        customFontData: data,
        nameStyle: { ...prev.nameStyle, font: 'custom' },
      }))
      onNotify(`Font “${file.name}” applied to your display name`)
    } catch {
      onNotify('Could not read that font file.')
    }
  }

  const applyAccent = (color: string) => {
    setSettings((prev) => ({
      ...prev,
      accent: color,
      accentMode: 'default',
      accentHistory: [...new Set([color, ...prev.accentHistory])].slice(0, 8),
    }))
    setProfile((prev) => ({ ...prev, accent: color }))
  }

  const applyAppBackground = (color: string) => {
    if (!isPremium) {
      onNotify('Custom app backgrounds are part of DihSeek+.')
      setTab('plus')
      return
    }
    setSettings((prev) => ({ ...prev, appBackground: color }))
  }

  const activeTheme = THEMES.find((theme) => theme.id === settings.theme) ?? THEMES[0]

  const selectTheme = (theme: (typeof THEMES)[number]) => {
    if (theme.premium && !isPremium) {
      onNotify('Crimson is a DihSeek+ color theme.')
      setTab('plus')
      return
    }
    setSettings((prev) => ({ ...prev, theme: theme.id }))
    if (theme.id === 'crimson') {
      applyAccent('#ff4d5e')
    } else if (
      theme.id === 'discord' &&
      settings.accent.toLowerCase() === '#ff4d5e'
    ) {
      applyAccent('#4e5058')
    }
  }

  const saveEmail = () => {
    const value = emailDraft.trim()
    if (value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      onNotify('Enter a valid email address.')
      return
    }
    updateProfile({ email: value })
    onNotify(value ? 'Email saved' : 'Email removed')
  }

  const savePassword = () => {
    if (profile.passwordHash) {
      if (hashPassword(passwordDraft.current) !== profile.passwordHash) {
        onNotify('Current password is incorrect.')
        return
      }
    }
    if (passwordDraft.next.length < 6) {
      onNotify('Use at least 6 characters for the new password.')
      return
    }
    if (passwordDraft.next !== passwordDraft.confirm) {
      onNotify('The new passwords do not match.')
      return
    }
    updateProfile({ passwordHash: hashPassword(passwordDraft.next) })
    setPasswordDraft({ current: '', next: '', confirm: '' })
    onNotify('Password saved — it is required next time you sign in.')
  }

  const removePassword = () => {
    if (!window.confirm('Remove the sign-in password from this local account?')) return
    updateProfile({ passwordHash: '' })
    setPasswordDraft({ current: '', next: '', confirm: '' })
    onNotify('Password removed')
  }

  const toggleTwoFactor = (value: boolean) => {
    if (value) {
      const code = profile.twoFactorCode || generateSecurityCode()
      updateProfile({ twoFactor: true, twoFactorCode: code })
      setShowCode(true)
      onNotify('2FA enabled — save the 6-digit code shown below')
      return
    }
    updateProfile({ twoFactor: false, twoFactorCode: '' })
    setShowCode(false)
    onNotify('2FA disabled')
  }

  const resetProfileCustomization = () => {
    if (!window.confirm('Reset your avatar, banner, name style, games and about text?')) return
    setProfile((prev) => ({
      ...prev,
      avatar: DEFAULT_PROFILE.avatar,
      avatarFrame: DEFAULT_PROFILE.avatarFrame,
      banner: DEFAULT_PROFILE.banner,
      bannerPreset: DEFAULT_PROFILE.bannerPreset,
      profileBackdrop: DEFAULT_PROFILE.profileBackdrop,
      nameStyle: DEFAULT_PROFILE.nameStyle,
      about: DEFAULT_PROFILE.about,
      pronouns: '',
      tag: DEFAULT_PROFILE.tag,
      status: DEFAULT_PROFILE.status,
      games: [],
      customFontName: '',
      customFontData: '',
    }))
    onNotify('Profile customization reset')
  }

  const copyText = (text: string, message: string) => {
    void writeClipboard(text).then((copied) => onNotify(copied ? message : text))
  }

  const exportData = () => {
    try {
      const data: Record<string, unknown> = {}
      for (let index = 0; index < localStorage.length; index++) {
        const key = localStorage.key(index)
        if (!key) continue
        const raw = localStorage.getItem(key)
        try {
          data[key] = raw ? JSON.parse(raw) : raw
        } catch {
          data[key] = raw
        }
      }
      const blob = new Blob([JSON.stringify({ app: 'DihSeek', version: APP_VERSION, exportedAt: new Date().toISOString(), data }, null, 2)], {
        type: 'application/json',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `dihseek-backup-${Date.now()}.json`
      link.click()
      URL.revokeObjectURL(url)
      onNotify('Backup downloaded')
    } catch {
      onNotify('Could not export local data.')
    }
  }

  const clearAllData = async () => {
    if (!window.confirm('Delete every local account, message, upload and setting? This cannot be undone.')) return
    if (!window.confirm('Really delete all DihSeek data on this device?')) return
    try {
      localStorage.clear()
    } catch {
      /* unavailable */
    }
    await clearMediaStore()
    window.location.reload()
  }

  const namePreview = (
    <NameText
      name={profile.displayName || 'Your name'}
      style={profile.nameStyle}
      animate={profile.nameStyle.animate && isPremium && !settings.reduceMotion}
      className="name-preview-text"
    />
  )

  const bannerStyle =
    profile.banner && !isVideoSrc(profile.banner)
      ? {
          backgroundImage: `url(${bannerSrc ?? ''})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : { background: profileBackdropCss(profile.profileBackdrop, profile.bannerPreset) }

  const profileCardBannerStyle = bannerStyle
  const profileCardStyle = {
    background: `linear-gradient(180deg, rgba(7, 12, 22, 0.16) 0%, rgba(7, 12, 22, 0.5) 46%, rgba(7, 12, 22, 0.88) 100%), ${profileBackdropCss(
      profile.profileBackdrop,
      profile.bannerPreset,
    )}`,
  }

  const customBadgePill = customBadgeActive && customBadge ? (
    <span
      className="profile-badge profile-badge-custom"
      title={`${customBadge.label} — ${customBadge.description || 'Custom DihSeek+ badge'}`}
    >
      <BadgeMark
        badge={{ ...customBadge, image: customBadgeImage(customBadge) }}
        size="sm"
      />
    </span>
  ) : null

  const settingsProfilePreview = (
    <div className="profile-card-preview settings-profile-preview" style={profileCardStyle}>
      <div className="card-preview-banner" style={profileCardBannerStyle}>
        <BannerVideo src={profile.banner} />
        <span className="profile-banner-scrim" />
      </div>
      <div className="card-preview-body">
        <div className="card-preview-avatar-row">
          <Avatar
            name={profile.displayName}
            src={profile.avatar || undefined}
            size={86}
            status={profile.status}
            showStatus
            ring
            isSelf
            frame={profile.avatarFrame}
          />
          <span className="profile-tag-pill">dihseek.app</span>
        </div>
        <h3>
          <NameText
            name={profile.displayName || 'Your name'}
            style={profile.nameStyle}
            animate={profile.nameStyle.animate && isPremium && !settings.reduceMotion}
          />
        </h3>
        <div className="profile-handle">
          <span>@{profile.username}</span>
          {visibleTags.map((tag) => (
            <ServerTagBadge key={tag.key} tag={tag} />
          ))}
        </div>
        {(profileBadges.length > 0 || customBadgePill) && (
          <div className="profile-badges">
            {profileBadges.map((badge) => (
              <span
                className="profile-badge"
                key={badge.id}
                title={`${badge.label} — ${badge.hint}`}
              >
                <BadgeMark badge={badge} size="sm" />
              </span>
            ))}
            {customBadgePill}
          </div>
        )}
        <div className="profile-follow-stats">
          <span>
            <strong>{followerCount}</strong> follower{followerCount === 1 ? '' : 's'}
          </span>
          <span className="profile-follow-dot" aria-hidden="true" />
          <span>
            <strong>{followingCount}</strong> following
          </span>
        </div>
        {profile.pronouns && <span className="profile-pronouns">{profile.pronouns}</span>}
        <div className="profile-section">
          <span className="profile-label">ABOUT ME</span>
          <p className="profile-about">{profile.about || 'Nothing here yet.'}</p>
        </div>
        <div className="profile-section">
          <span className="profile-label">SERVER ROLES</span>
          <div className="profile-roles">
            {serverRoles.length > 0 ? (
              serverRoles.map(({ role, serverId, serverName, serverTag }) => (
                <span
                  className="role-chip"
                  key={`${serverId}-${role.id}`}
                  title={`${serverName} · ${serverTag}`}
                  style={{
                    borderColor: `${role.color}55`,
                    background: `${role.color}14`,
                  }}
                >
                  {role.style ? (
                    <NameText
                      name={role.name}
                      style={role.style}
                      animate={role.style.animate}
                      className="role-chip-name"
                    />
                  ) : (
                    <span className="role-chip-name" style={{ color: role.color }}>
                      {role.name}
                    </span>
                  )}
                  <span className="role-chip-source">{serverTag}</span>
                </span>
              ))
            ) : (
              <span className="role-chip role-chip-fallback">No server roles yet</span>
            )}
          </div>
        </div>
        {profile.games.length > 0 && (
          <div className="profile-section">
            <span className="profile-label">GAMES</span>
            <div className="profile-games">
              {profile.games.map((id) => {
                const game = GAME_CATALOG.find((item) => item.id === id)
                if (!game) return null
                return (
                  <span
                    className="profile-game"
                    key={game.id}
                    style={{ background: game.gradient }}
                    title={game.name}
                  >
                    <span className="profile-game-emoji">{game.emoji}</span>
                    <span className="profile-game-name">{game.short}</span>
                  </span>
                )
              })}
            </div>
          </div>
        )}
        <div className="profile-section">
          <span className="profile-label">MEMBER SINCE</span>
          <p className="profile-about">{profile.memberSince}</p>
        </div>
      </div>
    </div>
  )

  /* ------------------------------------------------------------------ tabs */

  const profileTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Profile</h2>
          <p className="settings-subtitle">
            {editingProfile
              ? 'Customize your profile and watch the live preview update beside it.'
              : 'This is how your profile looks to people on DihSeek.'}
          </p>
        </div>
        <div className="profile-title-actions">
          {editingProfile ? (
            <button type="button" className="pill-btn" onClick={() => setEditingProfile(false)}>
              <Icon name="chevronRight" size={15} /> Back to preview
            </button>
          ) : (
            <button
              type="button"
              className="pill-btn pill-primary"
              onClick={() => setEditingProfile(true)}
            >
              <Icon name="edit" size={15} /> Modify profile
            </button>
          )}
          <span className="autosave-pill">
            <Icon name="check" size={13} /> Autosaved
          </span>
        </div>
      </div>

      {!editingProfile && (
        <div className="profile-preview-mode">
          <div className="profile-preview-stage">
            <span className="profile-preview-halo" aria-hidden="true" />
            {settingsProfilePreview}
          </div>
          <aside className="profile-preview-side">
            <span className="profile-preview-eyebrow">YOUR PROFILE CARD</span>
            <h3>A preview before anyone clicks.</h3>
            <p>
              This is the card people see in chat, in the member list, and when they open your
              name. Everything below is synced from this device.
            </p>
            <div className="profile-preview-list">
              <span>
                <Icon name="spark" size={14} /> Animated name and avatar frame
              </span>
              <span>
                <Icon name="image" size={14} /> Banner, color or two-color gradient
              </span>
              <span>
                <Icon name="tag" size={14} /> Server tags and role chips
              </span>
            </div>
            <button
              type="button"
              className="pill-btn pill-primary profile-preview-cta"
              onClick={() => setEditingProfile(true)}
            >
              <Icon name="edit" size={15} /> Modify profile
            </button>
            <span className="save-hint">Changes save automatically while you edit.</span>
          </aside>
        </div>
      )}

      <div className={`profile-edit-layout ${editingProfile ? 'is-editing' : ''}`}>
        <div className={`profile-editor ${editingProfile ? '' : 'is-hidden'}`}>
        <div className="profile-editor-banner" style={bannerStyle}>
          <BannerVideo src={profile.banner} />
          <div className="profile-editor-banner-actions">
            <button type="button" className="glass-btn" onClick={() => bannerInput.current?.click()}>
              <Icon name="image" size={15} /> Change banner
            </button>
            {profile.banner && (
              <button
                type="button"
                className="glass-btn glass-btn-danger"
                onClick={() => {
                  updateProfile({ banner: '' })
                  onNotify('Custom banner removed')
                }}
                title="Remove custom banner"
              >
                <Icon name="trash" size={15} />
              </button>
            )}
          </div>
          <span className="media-hint-badge">Animated GIF, WebP, APNG or short video</span>
          <input
            ref={bannerInput}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            hidden
            onChange={(event) => handleMedia(event, 'banner')}
          />
        </div>

        <div className="profile-editor-identity">
          <button
            type="button"
            className="profile-editor-avatar"
            onClick={() => avatarInput.current?.click()}
            title="Change avatar"
          >
            <Avatar
              name={profile.displayName}
              src={profile.avatar || undefined}
              size={88}
              status={profile.status}
              showStatus
              ring
              isSelf
              frame={profile.avatarFrame}
            />
            <span className="avatar-edit-overlay">
              <Icon name="edit" size={18} />
            </span>
          </button>
          <input
            ref={avatarInput}
            type="file"
            accept="image/*,video/mp4,video/webm,video/quicktime"
            hidden
            onChange={(event) => handleMedia(event, 'avatar')}
          />
          <div className="profile-editor-meta">
            <div className="profile-editor-name">
              {namePreview}
            </div>
            <span className="profile-editor-handle">@{profile.username || 'username'}</span>
            {visibleTags.length > 0 && (
              <span className="profile-editor-badges">
                {visibleTags.slice(0, 3).map((tag) => (
                  <ServerTagBadge key={tag.key} tag={tag} />
                ))}
              </span>
            )}
            <span className="profile-editor-hint">Avatar supports animated GIF/WebP and short video.</span>
          </div>
          {profile.avatar && (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                updateProfile({ avatar: '' })
                onNotify('Custom avatar removed')
              }}
            >
              Reset avatar
            </button>
          )}
        </div>

        <div className="editor-section profile-backdrop-section">
          <SectionHead
            title="Profile background"
            hint="Use a preset, one solid color, or a gradient made from two colors."
          />
          <div className="segmented profile-backdrop-mode">
            {(['preset', 'solid', 'gradient'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`segmented-item ${
                  (profile.profileBackdrop?.mode ?? 'preset') === mode ? 'is-active' : ''
                }`}
                onClick={() => updateBackdrop({ mode })}
              >
                {mode === 'preset' ? 'Preset' : mode === 'solid' ? 'Solid color' : '2-color gradient'}
              </button>
            ))}
          </div>

          {profile.banner && (
            <div className="profile-backdrop-note">
              <Icon name="image" size={14} />
              <span>
                Your custom banner is covering this background. Remove it to show the color
                instead.
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={() => updateProfile({ banner: '' })}
              >
                Remove banner
              </button>
            </div>
          )}

          {(profile.profileBackdrop?.mode ?? 'preset') === 'preset' ? (
            <div className="banner-preset-row">
              <span className="field-label">BANNER PRESET</span>
              <div className="banner-presets">
                {BANNER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.label}
                    className={`banner-swatch ${
                      !profile.banner && profile.bannerPreset === preset.id ? 'is-selected' : ''
                    }`}
                    style={{ background: preset.css }}
                    onClick={() =>
                      updateProfile({ bannerPreset: preset.id, banner: '' })
                    }
                  />
                ))}
              </div>
            </div>
          ) : (
            <div className="profile-backdrop-colors">
              <label className="color-field">
                <span className="field-label">
                  {(profile.profileBackdrop?.mode ?? 'preset') === 'gradient'
                    ? 'COLOR 1'
                    : 'BACKGROUND COLOR'}
                </span>
                <span className="color-input-wrap">
                  <input
                    type="color"
                    value={profile.profileBackdrop?.color ?? '#5ecfff'}
                    onChange={(event) =>
                      updateBackdrop({ color: event.target.value, mode: profile.profileBackdrop?.mode })
                    }
                  />
                  <span className="color-hex">{profile.profileBackdrop?.color ?? '#5ecfff'}</span>
                </span>
              </label>
              {(profile.profileBackdrop?.mode ?? 'preset') === 'gradient' && (
                <label className="color-field">
                  <span className="field-label">COLOR 2</span>
                  <span className="color-input-wrap">
                    <input
                      type="color"
                      value={profile.profileBackdrop?.color2 ?? '#a855f7'}
                      onChange={(event) => updateBackdrop({ color2: event.target.value })}
                    />
                    <span className="color-hex">
                      {profile.profileBackdrop?.color2 ?? '#a855f7'}
                    </span>
                  </span>
                </label>
              )}
              <span
                className="profile-backdrop-swatch"
                style={{
                  background:
                    (profile.profileBackdrop?.mode ?? 'preset') === 'gradient'
                      ? `linear-gradient(135deg, ${profile.profileBackdrop?.color ?? '#5ecfff'}, ${profile.profileBackdrop?.color2 ?? '#a855f7'})`
                      : profile.profileBackdrop?.color ?? '#5ecfff',
                }}
                aria-hidden="true"
              />
            </div>
          )}
        </div>

        <div className="editor-section">
          <SectionHead
            title="Avatar frame"
            hint="Owned frames can be equipped here. Every frame is shown anywhere your avatar appears."
            action={
              <button
                type="button"
                className="pill-btn frame-shop-link"
                onClick={onOpenFrameShop}
              >
                <Icon name="cart" size={13} /> Frame shop
              </button>
            }
          />
          <div className="frame-picker-summary">
            <span>
              <strong>{ownedFrameCount}</strong> of {AVATAR_FRAMES.length - 1} frames owned
            </span>
            <span>
              {equippedFrame && equippedFrame.id !== 'none'
                ? `${equippedFrame.label} equipped`
                : 'No frame equipped'}
            </span>
          </div>
          <div className="avatar-frame-scroll">
            <div className="avatar-frame-grid is-collection">
              {AVATAR_FRAMES.map((frame) => {
                const selected = (profile.avatarFrame ?? 'none') === frame.id
                const owned = ownedFrameIds.has(frame.id)
                return (
                  <button
                    key={frame.id}
                    type="button"
                    className={`avatar-frame-choice ${selected ? 'is-selected' : ''} ${
                      owned ? '' : 'is-locked'
                    }`}
                    onClick={() => {
                      if (!owned) {
                        onNotify(
                          `${frame.label} is ${frame.price} gems in the frame shop.`,
                        )
                        onOpenFrameShop()
                        return
                      }
                      updateProfile({ avatarFrame: frame.id })
                    }}
                    aria-disabled={!owned}
                    title={
                      owned
                        ? frame.hint
                        : `${frame.hint} · Unlock for ${frame.price} gems`
                    }
                  >
                    <Avatar
                      name={profile.displayName}
                      src={profile.avatar || undefined}
                      size={40}
                      isSelf
                      frame={frame.id}
                    />
                    <span className="avatar-frame-copy">
                      <strong>
                        {frame.rarity && (
                          <span
                            className={`frame-rarity-dot rarity-${frame.rarity.toLowerCase()}`}
                            title={`${frame.rarity} frame`}
                            aria-label={`${frame.rarity} frame`}
                          />
                        )}
                        <span className="avatar-frame-name">{frame.label}</span>
                      </strong>
                      <span className="avatar-frame-hint">
                        {owned ? frame.hint : `${frame.price} gems`}
                      </span>
                    </span>
                    {selected ? (
                      <Icon name="check" size={14} />
                    ) : !owned ? (
                      <span className="avatar-frame-lock">
                        <Icon name="lock" size={12} />
                      </span>
                    ) : null}
                  </button>
                )
              })}
            </div>
          </div>
          {profile.avatarFrame !== 'none' && (
            <button
              type="button"
              className="frame-remove-btn"
              onClick={() => updateProfile({ avatarFrame: 'none' })}
            >
              <Icon name="close" size={11} /> Remove equipped frame
            </button>
          )}
          <p className="frame-shop-hint">
            <Icon name="spark" size={12} /> {AVATAR_FRAMES.length - 1 - ownedFrameCount} more
            frames can be unlocked with gems in the frame shop.
          </p>
        </div>

        <div className="field-grid">
          <label className="field">
            <span className="field-label">DISPLAY NAME</span>
            <input
              className="text-input"
              value={profile.displayName}
              maxLength={32}
              onChange={(event) => updateProfile({ displayName: event.target.value })}
              placeholder="Your name"
            />
          </label>
          <label className="field">
            <span className="field-label">USERNAME · 2–14</span>
            <input
              className="text-input"
              value={profile.username}
              maxLength={14}
              onChange={(event) =>
                updateProfile({ username: event.target.value.replace(/\s+/g, '').toLowerCase() })
              }
              placeholder="username"
            />
          </label>
          <label className="field">
            <span className="field-label">PRONOUNS</span>
            <input
              className="text-input"
              value={profile.pronouns}
              maxLength={24}
              onChange={(event) => updateProfile({ pronouns: event.target.value })}
              placeholder="they / them"
            />
          </label>
        </div>

        <label className="field">
          <span className="field-label">
            ABOUT ME <span className="char-count">{profile.about.length} / 190</span>
          </span>
          <textarea
            className="text-input text-area"
            value={profile.about}
            maxLength={190}
            rows={3}
            onChange={(event) => updateProfile({ about: event.target.value })}
            placeholder="Tell people a little about yourself…"
          />
        </label>

        <div className="field profile-server-tag-field">
          <span className="field-label">
            <span className="field-label-inline">
              SERVER TAG <span className="tag-optional-pill">Optional</span>
            </span>
            <span className="profile-tag-current">
              {visibleTags[0] ? (
                <ServerTagBadge tag={visibleTags[0]} />
              ) : (
                <span className="profile-server-tag-empty">None</span>
              )}
            </span>
          </span>
          <div className="profile-tag-list" role="radiogroup" aria-label="Choose a server tag">
            <button
              type="button"
              role="radio"
              aria-checked={!profile.serverTag || profile.serverTag === 'none'}
              className={`profile-tag-option ${
                !profile.serverTag || profile.serverTag === 'none' ? 'is-selected' : ''
              }`}
              onClick={() => updateProfile({ serverTag: 'none' })}
            >
              <span className="profile-tag-option-copy">
                <strong>No tag</strong>
                <span>Keep your name clean</span>
              </span>
              <span className="profile-tag-option-preview">
                <span className="profile-server-tag-empty">None</span>
              </span>
            </button>
            {serverTags.map((tag) => (
              <button
                key={tag.key}
                type="button"
                role="radio"
                aria-checked={profile.serverTag === tag.key}
                className={`profile-tag-option ${
                  profile.serverTag === tag.key ? 'is-selected' : ''
                }`}
                onClick={() => updateProfile({ serverTag: tag.key })}
              >
                <span className="profile-tag-option-copy">
                  <strong>{tag.serverName}</strong>
                  <span>{tag.roleName ? `${tag.roleName} role badge` : 'Server badge'}</span>
                </span>
                <span className="profile-tag-option-preview">
                  <ServerTagBadge tag={tag} />
                </span>
              </button>
            ))}
            {serverTags.length === 0 && (
              <div className="profile-tag-empty">
                <Icon name="tag" size={16} />
                <span>Earn a server tag by joining a server that has one enabled.</span>
              </div>
            )}
          </div>
          <p className="profile-tag-hint">
            Only one tag can be equipped at a time. Server owners create and customize tags from
            Server settings → Server tag.
          </p>
        </div>

        {canManageBadges && earnedBadges.length > 0 && (
          <div className="editor-section">
            <SectionHead
              title="Badge overview"
              hint="Only badges you have earned are listed here. The full badge catalog and staff grants live in the Admin panel."
              action={
                <span className="profile-badge-earned-count">
                  {earnedBadgeCount} earned
                </span>
              }
            />
            <div className="profile-badge-picker">
              {earnedBadges.map((badge) => {
                const selected = (profile.badges ?? []).includes(badge.id)
                return (
                  <button
                    key={badge.id}
                    type="button"
                    className={`profile-badge-choice ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() =>
                      updateProfile({
                        badges: selected
                          ? (profile.badges ?? []).filter((id) => id !== badge.id)
                          : [...(profile.badges ?? []), badge.id],
                      })
                    }
                  >
                    <BadgeMark badge={badge} size="sm" />
                    <span className="profile-badge-choice-copy">
                      <strong>{badge.label}</strong>
                      <span>{badge.hint}</span>
                    </span>
                    <span className="profile-badge-choice-check">
                      {selected ? <Icon name="check" size={13} /> : <Icon name="plus" size={13} />}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="profile-badge-live">
              <span className="profile-badge-live-label">PREVIEW</span>
              <span className="profile-badge-live-name">
                {profile.displayName || 'Your name'}
              </span>
              <span className="profile-badges">
                {profileBadges.length > 0 || customBadgePill ? (
                  <>
                    {profileBadges.map((badge) => (
                      <span
                        className="profile-badge"
                        key={badge.id}
                        title={`${badge.label} — ${badge.hint}`}
                      >
                        <BadgeMark badge={badge} size="sm" />
                      </span>
                    ))}
                    {customBadgePill}
                  </>
                ) : (
                  <span className="profile-badge-live-empty">No badges selected</span>
                )}
              </span>
            </div>
          </div>
        )}

        <div className="editor-section">
          <SectionHead
            title="Custom badge"
            hint="DihSeek+ members can design one extra badge that only they wear."
            action={<span className="premium-chip"><Icon name="crown" size={12} /> DIHSEEK+</span>}
          />
          <div className={`custom-badge-editor ${!isPremium ? 'is-locked' : ''}`}>
            <div className="custom-badge-preview">
              <span
                className="profile-badge"
                title={profile.customBadge?.label || 'DIHSEEK+'}
              >
                <BadgeMark
                  badge={{
                    color: profile.customBadge?.color ?? '#f5c451',
                    glyph: profile.customBadge?.glyph,
                    logo: profile.customBadge?.logo,
                    image: customBadgeImage(profile.customBadge),
                  }}
                  size="sm"
                />
              </span>
              <span className="custom-badge-preview-hint">
                {isPremium
                  ? `${profile.customBadge?.label || 'DIHSEEK+'} · shown on your profile card. Click it to open the badge window.`
                  : 'A developer can grant DihSeek+ access to unlock this.'}
              </span>
            </div>
            <div className="custom-badge-fields">
              <label className="field">
                <span className="field-label">LABEL · 10</span>
                <input
                  className="text-input"
                  value={profile.customBadge?.label ?? ''}
                  maxLength={10}
                  disabled={!isPremium}
                  placeholder="DIHSEEK+"
                  onChange={(event) =>
                    updateCustomBadge({
                      label: event.target.value.toUpperCase().slice(0, 10),
                    })
                  }
                />
              </label>
              <label className="field">
                <span className="field-label">GLYPH · 2</span>
                <input
                  className="text-input"
                  value={profile.customBadge?.glyph ?? ''}
                  maxLength={2}
                  disabled={!isPremium}
                  placeholder="✦"
                  onChange={(event) => updateCustomBadge({ glyph: event.target.value.slice(0, 2) })}
                />
              </label>
              <label className="field">
                <span className="field-label">COLOR</span>
                <span className="color-input-wrap">
                  <input
                    type="color"
                    value={profile.customBadge?.color ?? '#f5c451'}
                    disabled={!isPremium}
                    onChange={(event) => updateCustomBadge({ color: event.target.value })}
                  />
                  <span className="color-hex">{profile.customBadge?.color ?? '#f5c451'}</span>
                </span>
              </label>
              <label className="field custom-badge-description">
                <span className="field-label">DESCRIPTION · 72</span>
                <input
                  className="text-input"
                  value={profile.customBadge?.description ?? ''}
                  maxLength={72}
                  disabled={!isPremium}
                  placeholder="What this badge means"
                  onChange={(event) => updateCustomBadge({ description: event.target.value })}
                />
              </label>
              <div className="field custom-badge-logo">
                <span className="field-label">BADGE LOGO</span>
                <div className="custom-badge-logo-row">
                  <button
                    type="button"
                    className="pill-btn"
                    disabled={!isPremium}
                    onClick={() => badgeLogoInput.current?.click()}
                  >
                    <Icon name="upload" size={14} /> Upload logo
                  </button>
                  {profile.customBadge?.logo && (
                    <button
                      type="button"
                      className="text-btn"
                      disabled={!isPremium}
                      onClick={() => updateCustomBadge({ logo: '' })}
                    >
                      Remove
                    </button>
                  )}
                  <span className="save-hint">
                    PNG, SVG, WebP or GIF · square works best
                  </span>
                  <input
                    ref={badgeLogoInput}
                    type="file"
                    accept="image/*"
                    hidden
                    onChange={(event) => void handleBadgeLogo(event)}
                  />
                </div>
              </div>
              <label className="toggle-inline custom-badge-toggle">
                <span>Show badge</span>
                <Toggle
                  checked={Boolean(profile.customBadge?.enabled) && isPremium}
                  onChange={(value) => {
                    if (!isPremium) {
                      onNotify('Custom badges are part of DihSeek+.')
                      return
                    }
                    updateCustomBadge({ enabled: value })
                  }}
                  label="Show custom badge"
                />
              </label>
            </div>
            {!isPremium && (
              <button type="button" className="custom-badge-upgrade" onClick={() => setTab('plus')}>
                <Icon name="spark" size={14} /> See what DihSeek+ unlocks
              </button>
            )}
          </div>
        </div>

        <div className="editor-section">
          <SectionHead
            title="Profile font"
            hint="Used for your name outside servers. Server roles control how you appear in each server."
            action={
              <button
                type="button"
                className="pill-btn"
                onClick={() => fontInput.current?.click()}
              >
                <Icon name="upload" size={15} /> Upload font
              </button>
            }
          />
          <div className="font-grid">
            {FONT_OPTIONS.map((font) => (
              <button
                key={font.id}
                type="button"
                className={`font-choice ${profile.nameStyle.font === font.id ? 'is-selected' : ''}`}
                onClick={() => updateName({ font: font.id as Profile['nameStyle']['font'] })}
              >
                <span className="font-preview" style={{ fontFamily: fontStack(font.id) }}>
                  DihSeek
                </span>
                <span className="font-meta">
                  <strong>{font.label}</strong>
                  <span>{font.hint}</span>
                </span>
              </button>
            ))}
            <button
              type="button"
              className={`font-choice ${profile.nameStyle.font === 'custom' ? 'is-selected' : ''}`}
              onClick={() => {
                if (profile.customFontData) updateName({ font: 'custom' })
                else fontInput.current?.click()
              }}
            >
              <span
                className="font-preview"
                style={{
                  fontFamily: profile.customFontData
                    ? `'DihSeekCustom', 'Inter', sans-serif`
                    : fontStack('default'),
                }}
              >
                {profile.customFontName || 'Your font'}
              </span>
              <span className="font-meta">
                <strong>Custom</strong>
                <span>{profile.customFontData ? 'Uploaded font' : 'TTF, OTF, WOFF · 2 MB'}</span>
              </span>
            </button>
          </div>
          <input
            ref={fontInput}
            type="file"
            accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2"
            hidden
            onChange={handleFont}
          />
          {profile.customFontData && (
            <div className="inline-note">
              <span>
                <Icon name="check" size={13} /> {profile.customFontName || 'Custom font'} loaded
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  setProfile((prev) => ({
                    ...prev,
                    customFontName: '',
                    customFontData: '',
                    nameStyle: {
                      ...prev.nameStyle,
                      font: prev.nameStyle.font === 'custom' ? 'default' : prev.nameStyle.font,
                    },
                  }))
                  onNotify('Custom font removed')
                }}
              >
                Remove
              </button>
            </div>
          )}
        </div>

        <div className="editor-section">
          <SectionHead
            title="Display name style"
            hint="Your name follows the highest role you have in each server."
          />
          <div className="settings-hint-card">
            <Icon name="shield" size={18} />
            <p>
              Display name colors, gradients and animations are set per server role. To change
              how your name looks, open that server&apos;s settings → <strong>Roles</strong> and
              edit a role you have. The style applies only inside that server. Outside servers
              your profile style is unchanged.
            </p>
          </div>
          <p className="settings-hint-text">
            A role with no style uses its role color. The default member role stays white.
          </p>
        </div>

        <div className="editor-section">
          <SectionHead title="Status" hint="Set how you appear to everyone in DihSeek." />
          <div className="status-grid">
            {STATUS_OPTIONS.map((status) => (
              <button
                key={status}
                type="button"
                className={`status-choice status-choice-${status} ${
                  profile.status === status ? 'is-selected' : ''
                }`}
                onClick={() => updateProfile({ status })}
              >
                <span className={`status-dot status-${status}`} />
                {STATUS_LABEL[status]}
                {profile.status === status && <Icon name="check" size={15} className="status-check" />}
              </button>
            ))}
          </div>
        </div>

        <div className="editor-section">
          <SectionHead
            title="Games you play"
            hint="Shown on your profile card and used by Teammates search."
          />
          <div className="game-chip-grid">
            {GAME_CATALOG.map((game) => {
              const selected = profile.games.includes(game.id)
              return (
                <button
                  key={game.id}
                  type="button"
                  className={`game-chip ${selected ? 'is-selected' : ''}`}
                  onClick={() =>
                    updateProfile({
                      games: selected
                        ? profile.games.filter((id) => id !== game.id)
                        : [...profile.games, game.id],
                    })
                  }
                >
                  <span className="game-chip-art" style={{ background: game.gradient }}>
                    {game.emoji}
                    <img src={game.image} alt="" loading="lazy" draggable={false} />
                  </span>
                  <span>
                    <strong>{game.name}</strong>
                    <span>{game.tag}</span>
                  </span>
                  {selected && <Icon name="check" size={14} />}
                </button>
              )
            })}
          </div>
        </div>

        <div className="editor-section">
          <SectionHead title="Account info" hint="Your public identifiers on this server." />
          <div className="field-grid readonly-grid">
            <div className="readonly-field">
              <span className="field-label">USERNAME</span>
              <span>{profile.username || 'you'}</span>
            </div>
            <div className="readonly-field">
              <span className="field-label">DISPLAY NAME</span>
              <span>{profile.displayName || 'You'}</span>
            </div>
            <div className="readonly-field">
              <span className="field-label">MEMBER SINCE</span>
              <span>{profile.memberSince}</span>
            </div>
            <div className="readonly-field">
              <span className="field-label">USER ID · PERMANENT</span>
              <span className="mono">
                {settings.privacy.streamerMode
                  ? '•••• •••• •••• ••••'
                  : formatUserId(profile.userId)}
              </span>
            </div>
          </div>
        </div>

        <div className="settings-footer-row">
          <button type="button" className="pill-btn pill-danger" onClick={resetProfileCustomization}>
            <Icon name="refresh" size={15} /> Reset profile
          </button>
          <span className="save-hint">
            Uploads are stored in IndexedDB · {mediaHint('banner')}
          </span>
        </div>
        </div>

        {editingProfile && (
          <aside className="profile-edit-side">
            <div className="profile-edit-side-head">
              <span className="profile-preview-eyebrow">LIVE PREVIEW</span>
              <span className="save-hint">Saved as you edit</span>
            </div>
            {settingsProfilePreview}
            <div className="profile-edit-side-note">
              <Icon name="spark" size={14} />
              <span>Avatar frames, backdrop colors and tags update instantly here.</span>
            </div>
          </aside>
        )}
      </div>
    </>
  )

  const appearanceTab = () => (
    <>
      <div className="settings-title-row appearance-title-row">
        <div>
          <h2>Appearance</h2>
          <p className="settings-subtitle">Make DihSeek look like yours. Changes apply live.</p>
        </div>
        <button
          type="button"
          className={`pill-btn pill-ghost appearance-preview-btn ${
            themePreviewOpen ? 'is-active' : ''
          }`}
          onClick={() => setThemePreviewOpen((open) => !open)}
          aria-expanded={themePreviewOpen}
        >
          <Icon name="spark" size={15} />
          {themePreviewOpen ? 'Hide preview' : 'Preview theme'}
        </button>
      </div>

      <div className="editor-section appearance-theme-section">
        <SectionHead title="Theme" hint="Choose the surface palette for the whole app." />

        {themePreviewOpen && (
          <div className={`appearance-theme-preview theme-preview-${settings.theme}`}>
            <div className="theme-preview appearance-theme-preview-stage">
              <span className="theme-preview-rail" />
              <span className="theme-preview-side" />
              <span className="theme-preview-main">
                <span />
                <span />
                <span />
                <span />
              </span>
            </div>
            <div className="appearance-theme-preview-meta">
              <span className="field-label">LIVE PREVIEW</span>
              <strong>{activeTheme.label}</strong>
              <span>{activeTheme.hint}</span>
            </div>
          </div>
        )}

        <span className="field-label appearance-group-label">DEFAULT THEMES</span>
        <div className="appearance-theme-row">
          {DEFAULT_THEMES.map((theme) => {
            const selected = settings.theme === theme.id
            return (
              <button
                key={theme.id}
                type="button"
                className={`appearance-theme-option theme-preview-${theme.id} ${
                  selected ? 'is-selected' : ''
                }`}
                onClick={() => selectTheme(theme)}
                aria-pressed={selected}
                title={theme.hint}
              >
                <span className="appearance-theme-swatch" aria-hidden="true">
                  {selected && (
                    <span className="appearance-theme-check">
                      <Icon name="check" size={12} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="appearance-theme-label">{theme.label}</span>
              </button>
            )
          })}
        </div>
        <div className="appearance-theme-divider" />

        <div className="appearance-group-head">
          <span className="field-label appearance-group-label">DIHSEEK+ COLOR THEMES</span>
          <span className="premium-chip">
            <Icon name="crown" size={11} /> DIHSEEK+
          </span>
        </div>
        <div className="appearance-theme-row">
          {PREMIUM_THEMES.map((theme) => {
            const selected = settings.theme === theme.id
            const locked = !isPremium
            return (
              <button
                key={theme.id}
                type="button"
                className={`appearance-theme-option is-premium theme-preview-${theme.id} ${
                  selected ? 'is-selected' : ''
                } ${locked ? 'is-locked' : ''}`}
                onClick={() => selectTheme(theme)}
                aria-pressed={selected}
                aria-disabled={locked}
                title={locked ? 'Crimson is included with DihSeek+' : theme.hint}
              >
                <span className="appearance-theme-swatch" aria-hidden="true">
                  {locked && (
                    <span className="appearance-theme-lock">
                      <Icon name="lock" size={12} />
                    </span>
                  )}
                  {selected && !locked && (
                    <span className="appearance-theme-check">
                      <Icon name="check" size={12} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className="appearance-theme-label">{theme.label}</span>
              </button>
            )
          })}
        </div>

        {isPremium ? (
          <p className="appearance-active-note">
            <Icon name="checkCircle" size={14} />
            DihSeek+ active — premium color themes unlocked.
          </p>
        ) : (
          <div className="appearance-plus-offer">
            <span className="appearance-plus-art" aria-hidden="true">
              <Icon name="crown" size={20} />
            </span>
            <div className="appearance-plus-copy">
              <strong>Make DihSeek look *juuust* right</strong>
              <span>
                Unlock Crimson, custom app backgrounds, animated frames, profile effects and a
                custom badge with DihSeek+.
              </span>
            </div>
            <button type="button" className="pill-btn pill-primary" onClick={() => setTab('plus')}>
              Try it out
            </button>
          </div>
        )}
      </div>

      <div className="editor-section theme-customizer">
        <SectionHead
          title="Customize your theme"
          hint="Accent colors, app background and glow styles layer over the theme you picked."
        />
        <div
          className={`theme-customizer-preview theme-preview-${settings.theme} ${
            isPremium && settings.appBackground ? 'has-custom-bg-preview' : ''
          }`}
        >
          <div className="theme-customizer-chat" aria-hidden="true">
            <span className="theme-customizer-rail" />
            <span className="theme-customizer-thread">
              <span className="theme-customizer-msg">
                <span className="theme-customizer-avatar" />
                <span className="theme-customizer-lines">
                  <span />
                  <span />
                  <span />
                </span>
              </span>
              <span className="theme-customizer-composer">
                <span className="theme-customizer-dot" />
                <span className="theme-customizer-input" />
                <span className="theme-customizer-send" />
              </span>
            </span>
          </div>
          <div className="theme-customizer-meta">
            <span className="theme-customizer-chip" aria-hidden="true" />
            <div>
              <strong>{activeTheme.label}</strong>
              <span>
                {settings.accent.toUpperCase()} accent ·{' '}
                {settings.accentMode === 'solid'
                  ? 'Solid'
                  : settings.accentMode === 'soft'
                    ? 'Soft'
                    : 'Glow'}
              </span>
            </div>
          </div>
        </div>
        <span className="field-label theme-customizer-label">ACCENT COLOR</span>
        <div className="accent-row">
          {ACCENTS.map((color) => (
            <button
              key={color}
              type="button"
              className={`accent-swatch ${settings.accent === color ? 'is-selected' : ''}`}
              style={{ background: color }}
              onClick={() => applyAccent(color)}
              aria-label={`Accent ${color}`}
            />
          ))}
        </div>
        <div className="segmented">
          {(['default', 'solid', 'soft'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`segmented-item ${
                (settings.accentMode === 'history' ? 'default' : settings.accentMode) === mode
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => setSettings((prev) => ({ ...prev, accentMode: mode }))}
            >
              {mode === 'default' ? 'Glow' : mode === 'solid' ? 'Solid' : 'Soft'}
            </button>
          ))}
        </div>
        {settings.accentHistory.length > 0 && (
          <div className="accent-history">
            <span className="field-label">RECENT</span>
            {settings.accentHistory.map((color) => (
              <button
                key={color}
                type="button"
                className="accent-history-dot"
                style={{ background: color }}
                onClick={() => applyAccent(color)}
                title={color}
                aria-label={`Use accent ${color}`}
              />
            ))}
          </div>
        )}

        <div className="app-bg-divider" />
        <div className="app-bg-head">
          <div className="app-bg-copy">
            <span className="field-label">APP BACKGROUND</span>
            <p>Paints the whole app — sidebars, chat and top bar. Shades auto-darken for readable text.</p>
          </div>
          <span className="premium-chip">
            <Icon name="crown" size={11} /> DIHSEEK+
          </span>
        </div>
        <div className="app-bg-row">
          <button
            type="button"
            className={`app-bg-default ${
              !settings.appBackground || !isPremium ? 'is-selected' : ''
            }`}
            aria-pressed={!settings.appBackground || !isPremium}
            onClick={() => setSettings((prev) => ({ ...prev, appBackground: '' }))}
          >
            Theme default
          </button>
          {BACKGROUND_PRESETS.map((preset) => {
            const selected = isPremium && settings.appBackground === preset.color
            return (
              <button
                key={preset.color}
                type="button"
                className={`app-bg-swatch ${selected ? 'is-selected' : ''} ${
                  isPremium ? '' : 'is-locked'
                }`}
                style={{ background: preset.color }}
                onClick={() => applyAppBackground(preset.color)}
                title={isPremium ? preset.label : 'Included with DihSeek+'}
                aria-label={`${preset.label} app background`}
                aria-pressed={selected}
                aria-disabled={!isPremium}
              >
                {selected && <Icon name="check" size={11} strokeWidth={3} />}
                {!isPremium && (
                  <span className="app-bg-lock">
                    <Icon name="lock" size={10} />
                  </span>
                )}
              </button>
            )
          })}
          {isPremium ? (
            <label className="app-bg-picker" title="Pick any background color">
              <span
                className="app-bg-picker-swatch"
                style={{ background: settings.appBackground || '#3b3f52' }}
              />
              <span className="app-bg-picker-label">Custom</span>
              <input
                type="color"
                value={settings.appBackground || '#3b3f52'}
                onChange={(event) => applyAppBackground(event.target.value)}
              />
            </label>
          ) : (
            <button
              type="button"
              className="app-bg-picker is-locked"
              onClick={() => applyAppBackground('#3b3f52')}
              title="Included with DihSeek+"
            >
              <span className="app-bg-picker-swatch" />
              <span className="app-bg-picker-label">Custom</span>
              <Icon name="lock" size={11} />
            </button>
          )}
        </div>
        {!isPremium && (
          <p className="app-bg-lock-note">
            <Icon name="lock" size={12} />
            Custom app backgrounds are part of DihSeek+.
            <button type="button" onClick={() => setTab('plus')}>
              Unlock
            </button>
          </p>
        )}
      </div>

      <div className="editor-section">
        <SectionHead
          title="Effects"
          hint="Small visual touches that follow the rest of your theme."
        />
        <SettingsRow
          title="Cursor glow"
          hint={
            settings.reduceMotion
              ? 'Paused while Reduce motion is on.'
              : 'A soft spotlight follows your pointer across cards and panels.'
          }
        >
          <Toggle
            checked={settings.glowCards}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, glowCards: value }))
            }
            label="Cursor glow"
          />
        </SettingsRow>
        {settings.glowCards && (
          <div className="glow-color-row">
            <span className="field-label">GLOW COLOR</span>
            <div className="glow-swatches">
              {GLOW_COLORS.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  className={`glow-swatch ${
                    settings.glowColor === color.id ? 'is-selected' : ''
                  }`}
                  style={{ background: glowColorHex(color.id, settings.accent) }}
                  onClick={() =>
                    setSettings((prev) => ({ ...prev, glowColor: color.id }))
                  }
                  title={color.label}
                  aria-label={`${color.label} glow`}
                />
              ))}
            </div>
            <span className="glow-color-note">
              {settings.glowColor === 'accent'
                ? 'Follows your accent color.'
                : 'Fixed color, independent of your accent.'}
            </span>
          </div>
        )}
      </div>

      <div className="editor-section">
        <SectionHead title="Language & text" hint="Language affects dates and the HTML language tag." />
        <div className="two-col">
          <label className="field">
            <span className="field-label">LANGUAGE</span>
            <select
              className="text-input"
              value={settings.language}
              onChange={(event) =>
                setSettings((prev) => ({
                  ...prev,
                  language: event.target.value === 'fr' ? 'fr' : 'en',
                }))
              }
            >
              <option value="en">English</option>
              <option value="fr">Français</option>
            </select>
          </label>
          <label className="field">
            <span className="field-label">CHAT FONT SIZE</span>
            <div className="slider-row slider-inline">
              <input
                type="range"
                min={11}
                max={18}
                value={settings.fontSize}
                onChange={(event) =>
                  setSettings((prev) => ({ ...prev, fontSize: Number(event.target.value) }))
                }
              />
              <span className="slider-value">{settings.fontSize}px</span>
            </div>
          </label>
        </div>
        <SettingsRow title="Reduce motion" hint="Pauses animated names, wallpaper motion and shiny effects.">
          <Toggle
            checked={settings.reduceMotion}
            onChange={(value) => setSettings((prev) => ({ ...prev, reduceMotion: value }))}
            label="Reduce motion"
          />
        </SettingsRow>
        <SettingsRow title="Energy saver" hint="Turns down motion after three idle minutes. Ctrl+E toggles it.">
          <Toggle
            checked={settings.energySaver}
            onChange={(value) => setSettings((prev) => ({ ...prev, energySaver: value }))}
            label="Energy saver"
          />
        </SettingsRow>
      </div>

      <div className="editor-section">
        <SectionHead title="Chat preferences" hint="Tune how messages and the composer behave." />
        <SettingsRow title="Show timestamps" hint="Display the time next to each message.">
          <Toggle
            checked={settings.chat.showTimestamps}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, chat: { ...prev.chat, showTimestamps: value } }))
            }
            label="Show timestamps"
          />
        </SettingsRow>
        <SettingsRow title="Enter sends a message" hint="Turn off to use Ctrl+Enter instead.">
          <Toggle
            checked={settings.chat.enterToSend}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, chat: { ...prev.chat, enterToSend: value } }))
            }
            label="Enter sends"
          />
        </SettingsRow>
        <SettingsRow title="Inline images" hint="Show image links directly in chat.">
          <Toggle
            checked={settings.chat.inlineImages}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, chat: { ...prev.chat, inlineImages: value } }))
            }
            label="Inline images"
          />
        </SettingsRow>
        <SettingsRow title="Compact messages" hint="Tighter spacing for more messages on screen.">
          <Toggle
            checked={settings.chat.compactMode}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, chat: { ...prev.chat, compactMode: value } }))
            }
            label="Compact messages"
          />
        </SettingsRow>
      </div>

      <div className="editor-section">
        <SectionHead
          title="Wallpaper"
          hint="Pick a scene, or upload an image, GIF or short video of your own."
        />
        <div className="wallpaper-grid">
          {WALLPAPER_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className={`wallpaper-card ${
                settings.wallpaper.preset === preset.id ? 'is-selected' : ''
              }`}
              onClick={() => setWallpaper({ preset: preset.id })}
            >
              <span className="wallpaper-thumb">
                {preset.id === 'none' ? (
                  <span className="thumb-black" />
                ) : (
                  <span className="thumb-clip">
                    <WallpaperArt preset={preset.id} />
                  </span>
                )}
                {settings.wallpaper.preset === preset.id && (
                  <span className="wallpaper-check">
                    <Icon name="check" size={13} strokeWidth={3} />
                  </span>
                )}
              </span>
              <span className="wallpaper-card-label">{preset.label}</span>
              <span className="wallpaper-card-hint">{preset.hint}</span>
            </button>
          ))}
        </div>

        <div className="custom-wallpaper">
          <div className="custom-wallpaper-head">
            <span className="field-label">CUSTOM WALLPAPER</span>
            <span className="save-hint">{mediaHint('wallpaper')}</span>
          </div>
          <div className="custom-wallpaper-row">
            <input
              className="text-input"
              value={wallpaperUrl.startsWith('idb:') || wallpaperUrl.startsWith('data:') ? '' : wallpaperUrl}
              onChange={(event) => setWallpaperUrl(event.target.value)}
              placeholder="Paste an image or video URL…"
            />
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                const value = wallpaperUrl.trim()
                if (!value) {
                  onNotify('Paste an image or video URL first.')
                  return
                }
                setWallpaper({ preset: 'custom', customUrl: value })
                onNotify('Wallpaper applied')
              }}
            >
              Apply URL
            </button>
            <button
              type="button"
              className="pill-btn pill-primary"
              onClick={() => wallpaperInput.current?.click()}
            >
              <Icon name="upload" size={15} /> Upload
            </button>
            <input
              ref={wallpaperInput}
              type="file"
              accept="image/*,video/mp4,video/webm,video/quicktime"
              hidden
              onChange={(event) => handleMedia(event, 'wallpaper')}
            />
          </div>
          {settings.wallpaper.preset === 'custom' && (
            <div className="custom-wallpaper-active">
              <span>
                <Icon name="image" size={14} /> Custom wallpaper active
              </span>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  setWallpaper({ preset: 'none', customUrl: '' })
                  setWallpaperUrl('')
                  onNotify('Custom wallpaper removed')
                }}
              >
                Remove
              </button>
            </div>
          )}
          {settings.wallpaper.preset === 'custom' && wallpaperSrc && isVideoSrc(settings.wallpaper.customUrl) && (
            <span className="save-hint">Video wallpaper is playing behind the app.</span>
          )}
        </div>
      </div>

      <div className="editor-section">
        <SectionHead title="Wallpaper tuning" hint="Blur and dim the image so the interface stays readable." />
        <div className="slider-row">
          <span>Blur</span>
          <input
            type="range"
            min={0}
            max={28}
            value={settings.wallpaper.blur}
            onChange={(event) => setWallpaper({ blur: Number(event.target.value) })}
          />
          <span className="slider-value">{settings.wallpaper.blur}px</span>
        </div>
        <div className="slider-row">
          <span>Dim</span>
          <input
            type="range"
            min={0}
            max={85}
            value={settings.wallpaper.dim}
            onChange={(event) => setWallpaper({ dim: Number(event.target.value) })}
          />
          <span className="slider-value">{settings.wallpaper.dim}%</span>
        </div>
        <div className="slider-row">
          <span>Zoom</span>
          <input
            type="range"
            min={100}
            max={140}
            value={settings.wallpaper.scale}
            onChange={(event) => setWallpaper({ scale: Number(event.target.value) })}
          />
          <span className="slider-value">{settings.wallpaper.scale}%</span>
        </div>
        <SettingsRow title="Snow particles" hint="Falling snow on Frost Forest and Deep Space.">
          <Toggle
            checked={settings.wallpaper.snow}
            onChange={(value) => setWallpaper({ snow: value })}
            label="Snow particles"
          />
        </SettingsRow>
      </div>

      <div className="settings-footer-row">
        <button
          type="button"
          className="pill-btn"
          onClick={() => {
            if (!window.confirm('Reset theme, accents and wallpaper to their defaults?')) return
            setSettings(DEFAULT_SETTINGS)
            setWallpaperUrl('')
            setProfile((prev) => ({ ...prev, accent: DEFAULT_SETTINGS.accent }))
            onNotify('Appearance reset')
          }}
        >
          <Icon name="refresh" size={15} /> Reset appearance
        </button>
        <span className="save-hint">Changes are saved automatically.</span>
      </div>
    </>
  )

  const accountTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>My account</h2>
          <p className="settings-subtitle">Manage the account you use to sign in on this device.</p>
        </div>
      </div>
      <div className="account-card">
        <Avatar
          name={profile.displayName}
          src={profile.avatar || undefined}
          size={64}
          status={profile.status}
          showStatus
          isSelf
          frame={profile.avatarFrame}
        />
        <div>
          <h3>
            <NameText
              name={profile.displayName}
              style={profile.nameStyle}
              animate={profile.nameStyle.animate && isPremium}
            />
          </h3>
          <span className="account-handle">@{profile.username}</span>
        </div>
        <span className="account-plan-pill">
          {isFounder ? 'FOUNDER' : isPremium ? 'DIHSEEK+' : 'MEMBER'}
        </span>
      </div>
      <div className="field-grid readonly-grid">
        <div className="readonly-field">
          <span className="field-label">EMAIL</span>
          <span>{settings.privacy.streamerMode ? 'Hidden in streamer mode' : profile.email || 'Not linked'}</span>
        </div>
        <div className="readonly-field">
          <span className="field-label">USER ID · PERMANENT</span>
          <span className="mono account-id-line">
            {settings.privacy.streamerMode
              ? '•••• •••• •••• ••••'
              : formatUserId(profile.userId)}
            <button
              type="button"
              className="account-id-copy"
              title="Copy user ID"
              aria-label="Copy user ID"
              onClick={() => {
                if (!profile.userId) {
                  onNotify('This account does not have an ID yet.')
                  return
                }
                copyText(
                  profile.userId,
                  `User ID copied · ${formatUserId(profile.userId)}`,
                )
              }}
            >
              <Icon name="copy" size={12} />
            </button>
          </span>
        </div>
        <div className="readonly-field">
          <span className="field-label">MEMBER SINCE</span>
          <span>{profile.memberSince}</span>
        </div>
        <div className="readonly-field">
          <span className="field-label">PLAN</span>
          <span>Founder · First user</span>
        </div>
      </div>

      <div className="editor-section">
        <SectionHead title="Email" hint="Used for account recovery and support replies on this device." />
        <div className="inline-form">
          <input
            className="text-input"
            type="email"
            value={emailDraft}
            onChange={(event) => setEmailDraft(event.target.value)}
            placeholder="you@example.com"
            aria-label="Account email"
          />
          <button type="button" className="pill-btn pill-primary" onClick={saveEmail}>
            Save email
          </button>
          {profile.email && (
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setEmailDraft('')
                updateProfile({ email: '' })
                onNotify('Email removed')
              }}
            >
              Remove
            </button>
          )}
        </div>
      </div>

      <div className="editor-section">
        <SectionHead
          title="Password"
          hint={
            profile.passwordHash
              ? 'A password is set. You will be asked for it when signing in to this account.'
              : 'Optional. Set a password to protect this local account at sign-in.'
          }
          action={
            profile.passwordHash ? (
              <button type="button" className="text-btn text-btn-danger" onClick={removePassword}>
                Remove password
              </button>
            ) : undefined
          }
        />
        <div className="password-grid">
          {profile.passwordHash && (
            <label className="field">
              <span className="field-label">CURRENT PASSWORD</span>
              <input
                className="text-input"
                type="password"
                value={passwordDraft.current}
                onChange={(event) =>
                  setPasswordDraft((prev) => ({ ...prev, current: event.target.value }))
                }
                placeholder="Current password"
                autoComplete="current-password"
              />
            </label>
          )}
          <label className="field">
            <span className="field-label">NEW PASSWORD</span>
            <input
              className="text-input"
              type="password"
              value={passwordDraft.next}
              onChange={(event) =>
                setPasswordDraft((prev) => ({ ...prev, next: event.target.value }))
              }
              placeholder="At least 6 characters"
              autoComplete="new-password"
            />
          </label>
          <label className="field">
            <span className="field-label">CONFIRM NEW PASSWORD</span>
            <input
              className="text-input"
              type="password"
              value={passwordDraft.confirm}
              onChange={(event) =>
                setPasswordDraft((prev) => ({ ...prev, confirm: event.target.value }))
              }
              placeholder="Repeat the new password"
              autoComplete="new-password"
            />
          </label>
        </div>
        <div className="settings-footer-row settings-footer-inline">
          <button type="button" className="pill-btn pill-primary" onClick={savePassword}>
            <Icon name="lock" size={15} /> Save password
          </button>
          <span className="save-hint">Hashes stay on this device. There is no server reset.</span>
        </div>
      </div>

      <div className="editor-section">
        <SectionHead
          title="Two-factor authentication"
          hint="Require a 6-digit local security code in addition to your password."
          action={<Toggle checked={profile.twoFactor} onChange={toggleTwoFactor} label="Two-factor authentication" />}
        />
        {profile.twoFactor && (
          <div className="security-code-card">
            <div>
              <span className="field-label">SECURITY CODE</span>
              <span className="security-code mono">
                {showCode ? profile.twoFactorCode : '••••••'}
              </span>
              <span className="save-hint">
                Enter this code after your password at sign-in. Keep it somewhere safe.
              </span>
            </div>
            <div className="security-code-actions">
              <button type="button" className="pill-btn" onClick={() => setShowCode((prev) => !prev)}>
                {showCode ? 'Hide' : 'Reveal'}
              </button>
              <button
                type="button"
                className="pill-btn"
                onClick={() => copyText(profile.twoFactorCode, 'Security code copied')}
              >
                <Icon name="copy" size={15} /> Copy
              </button>
              <button
                type="button"
                className="text-btn"
                onClick={() => {
                  const code = generateSecurityCode()
                  updateProfile({ twoFactorCode: code })
                  setShowCode(true)
                  onNotify('New security code generated')
                }}
              >
                Regenerate
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="editor-section">
        <SectionHead title="Sessions" hint="DihSeek is a local app, so this is the only signed-in session." />
        <div className="device-row">
          <span className="device-icon">
            <Icon name="monitor" size={18} />
          </span>
          <div>
            <strong>This device · Windows</strong>
            <span>Current session · active now</span>
          </div>
          <span className="device-current">CURRENT</span>
        </div>
        <div className="settings-footer-row settings-footer-inline">
          <button type="button" className="pill-btn" onClick={onLogout}>
            <Icon name="logout" size={15} /> Log out
          </button>
          <button type="button" className="pill-btn pill-danger" onClick={onDeleteAccount}>
            <Icon name="trash" size={15} /> Delete account
          </button>
        </div>
      </div>
    </>
  )

  const accountsTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Accounts</h2>
          <p className="settings-subtitle">Switch between real local accounts or add another one.</p>
        </div>
        <button
          type="button"
          className={`pill-btn pill-primary ${accountLimitReached ? 'is-locked' : ''}`}
          onClick={() => {
            if (accountLimitReached) {
              onNotify(
                isPremium
                  ? `This device can keep up to ${accountCap} local accounts. Remove one before adding another.`
                  : `Free accounts keep ${accountCap} local profiles. DihSeek+ raises the limit to ${LOCAL_ACCOUNT_LIMIT_PLUS}.`,
              )
              return
            }
            onAddAccount()
          }}
        >
          <Icon name={accountLimitReached ? 'lock' : 'plus'} size={15} /> Add account
        </button>
      </div>

      <div className="account-limit-note">
        <Icon name={isPremium ? 'checkCircle' : 'crown'} size={14} />
        <span>
          {isPremium
            ? `DihSeek+ is active — up to ${accountCap} local accounts (${accountCount} of ${accountCap} used).`
            : `Free accounts can keep ${accountCap} local profiles. DihSeek+ raises the cap to ${LOCAL_ACCOUNT_LIMIT_PLUS}. Existing profiles are grandfathered.`}
        </span>
        {!isPremium && (
          <button type="button" className="text-btn" onClick={() => setTab('plus')}>
            See DihSeek+
          </button>
        )}
      </div>

      <div className="account-list">
        {Object.values(accounts).map((account) => {
          const active = account.username === profile.username
          return (
            <div className={`account-row ${active ? 'is-active' : ''}`} key={account.username}>
              <Avatar
                name={account.displayName}
                src={account.avatar || undefined}
                size={38}
                status={active ? account.status : 'offline'}
                showStatus
                isSelf={active}
                frame={account.avatarFrame}
              />
              <div>
                <strong>
                  {account.displayName} {active && <span className="account-current">CURRENT</span>}
                  {(account.premium || account.username === 'founder') && (
                    <span className="account-premium-tag">
                      <Icon name="crown" size={10} /> DIHSEEK+
                    </span>
                  )}
                  {account.banned && <span className="account-banned-tag">BANNED</span>}
                </strong>
                <span>
                  @{account.username} · {account.memberSince}
                </span>
              </div>
              <div className="account-row-actions">
                {active ? (
                  <span className="account-active-label">Signed in</span>
                ) : (
                  <>
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => onSwitchAccount(account.username)}
                    >
                      Switch
                    </button>
                    <button
                      type="button"
                      className="text-btn text-btn-danger"
                      onClick={() => {
                        if (window.confirm(`Remove the local account @${account.username}?`)) {
                          onRemoveAccount(account.username)
                        }
                      }}
                    >
                      Remove
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        })}
      </div>

      <div className="editor-section">
        <SectionHead
          title="Connected game accounts"
          hint="Save the handles you want to show. Nothing leaves this device."
        />
        <div className="connected-list">
          {CONNECTED_SERVICES.map((service) => {
            const handle = profile.connections[service.id]
            const editing = connectingService === service.id
            return (
              <div className="connected-row" key={service.id}>
                <span className="connected-icon">{service.icon}</span>
                <div className="connected-meta">
                  <strong>{service.name}</strong>
                  <span>{handle ? handle : service.hint}</span>
                  {editing && (
                    <div className="connected-edit">
                      <input
                        className="text-input"
                        value={serviceHandle}
                        onChange={(event) => setServiceHandle(event.target.value)}
                        placeholder={`Your ${service.name} handle`}
                        maxLength={40}
                        autoFocus
                      />
                      <button
                        type="button"
                        className="pill-btn pill-primary"
                        onClick={() => {
                          const value = serviceHandle.trim()
                          if (!value) {
                            onNotify('Enter a handle first.')
                            return
                          }
                          updateProfile({
                            connections: { ...profile.connections, [service.id]: value },
                          })
                          setConnectingService(null)
                          setServiceHandle('')
                          onNotify(`${service.name} handle saved`)
                        }}
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        className="text-btn"
                        onClick={() => {
                          setConnectingService(null)
                          setServiceHandle('')
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
                {handle ? (
                  <div className="connected-actions">
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        setConnectingService(service.id)
                        setServiceHandle(handle)
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="text-btn text-btn-danger"
                      onClick={() => {
                        const next = { ...profile.connections }
                        delete next[service.id]
                        updateProfile({ connections: next })
                        onNotify(`${service.name} disconnected`)
                      }}
                    >
                      Disconnect
                    </button>
                  </div>
                ) : (
                  !editing && (
                    <button
                      type="button"
                      className="pill-btn"
                      onClick={() => {
                        setConnectingService(service.id)
                        setServiceHandle('')
                      }}
                    >
                      Connect
                    </button>
                  )
                )}
              </div>
            )
          })}
        </div>
      </div>

      <div className="settings-hint-card">
        <Icon name="shield" size={18} />
        <p>
          Accounts and connections stay in this browser. Signing in with a new username creates
          a real local account — nothing is simulated or shared with a server.
        </p>
      </div>
    </>
  )

  const profileCardTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Profile card</h2>
          <p className="settings-subtitle">This is how your card looks when someone clicks your avatar.</p>
        </div>
        <button
          type="button"
          className="pill-btn"
          onClick={() => copyText(`${PROFILE_LINK}@${profile.username}`, 'Profile link copied')}
        >
          <Icon name="link" size={15} /> Copy link
        </button>
      </div>
      {settingsProfilePreview}
      <div className="profile-card-tip">
        <Icon name="spark" size={16} />
        Change banner, avatar, font and animated name in{' '}
        <button type="button" className="text-btn" onClick={() => setTab('profile')}>
          Profile
        </button>
        .
      </div>
    </>
  )

  const plusTab = () => (
    <>
      <div className={`plus-hero ${isPremium ? 'is-active' : 'is-inactive'}`}>
        <span className="plus-glow" />
        <div className="plus-eyebrow">
          DihSeek+ · {isPremium ? 'ACTIVE' : 'LOCKED'}
        </div>
        <h2>
          {isPremium
            ? 'DihSeek+ is active on this account.'
            : 'One key. Every profile flex.'}
        </h2>
        <p>
          DihSeek+ unlocks animated avatar frames, animated display names, animated profile pictures,
          a custom badge, custom app backgrounds and up to {LOCAL_ACCOUNT_LIMIT_PLUS} local accounts
          — plus up to 1,000 gems sent to another account every day.
        </p>
        <div className="plus-price">
          {isPremium ? (
            <>
              <strong>Active</strong> on @{profile.username}
            </>
          ) : (
            <>
              <strong>Developer grant</strong> · no checkout on this device
            </>
          )}
        </div>
        <div className="plus-cta-row">
          <button
            type="button"
            className="pill-btn pill-primary plus-cta"
            onClick={() => setTab('profile')}
          >
            <Icon name="spark" size={16} /> Customize profile
          </button>
          {isDeveloper && !isPremium && (
            <button
              type="button"
              className="pill-btn"
              onClick={() => {
                updateProfile({ premium: true })
                onNotify('DihSeek+ activated for this account')
              }}
            >
              <Icon name="crown" size={16} /> Activate DihSeek+
            </button>
          )}
          <button type="button" className="pill-btn" onClick={onOpenRewards}>
            <Icon name="gift" size={16} /> Open rewards
          </button>
        </div>
        <div className="plus-status-row">
          <span className={`plus-status-chip ${isPremium ? 'is-on' : ''}`}>
            <Icon name={isPremium ? 'checkCircle' : 'lock'} size={13} />
            {isPremium ? 'DihSeek+ active' : 'Frames locked'}
          </span>
          <span className="plus-status-chip is-on">
            <Icon name="checkCircle" size={13} /> {Object.keys(accounts).length} local accounts
          </span>
        </div>
      </div>
      <div className="perk-grid">
        {[
          {
            icon: 'crown' as IconName,
            title: 'Avatar frames',
            hint: 'Animated Aurora, Ember, Gold, Ice, Neon, Holo and Galaxy rings',
          },
          {
            icon: 'spark' as IconName,
            title: 'Animated name',
            hint: 'Gradient, pulse and glow effects that move',
          },
          {
            icon: 'image' as IconName,
            title: 'Animated PFP',
            hint: 'GIF, APNG, WebP and short video profile pictures',
          },
          {
            icon: 'star' as IconName,
            title: 'Custom badge',
            hint: 'Design your own label, glyph and color',
          },
          {
            icon: 'palette' as IconName,
            title: 'Custom app background',
            hint: 'Recolor every panel and surface, not just the accent',
          },
          {
            icon: 'users' as IconName,
            title: `Up to ${LOCAL_ACCOUNT_LIMIT_PLUS} accounts`,
            hint: `Keep up to ${LOCAL_ACCOUNT_LIMIT_PLUS} local identities`,
          },
          {
            icon: 'send' as IconName,
            title: 'Gem transfer',
            hint: 'Send up to 1,000 gems per day from the shop',
          },
        ].map((perk) => (
          <div className="perk-card" key={perk.title}>
            <span className="perk-icon">
              <Icon name={perk.icon} size={18} />
            </span>
            <strong>{perk.title}</strong>
            <span>{perk.hint}</span>
          </div>
        ))}
      </div>
      <div className="settings-hint-card">
        <Icon name="info" size={18} />
        <p>
          There is no checkout or subscription in this local build. A developer can grant DihSeek+
          from Settings → Admin panel by user ID or @username.
        </p>
      </div>
    </>
  )

  const privacyTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Privacy</h2>
          <p className="settings-subtitle">Control what this app shows and who can reach you.</p>
        </div>
      </div>
      <div className="editor-section">
        <SectionHead title="Visibility" hint="These switches apply immediately across the app." />
        <SettingsRow title="Online status" hint="Show your status dot and online label.">
          <Toggle
            checked={settings.privacy.showOnlineStatus}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                privacy: { ...prev.privacy, showOnlineStatus: value },
              }))
            }
            label="Show online status"
          />
        </SettingsRow>
        <SettingsRow title="Current activity" hint="Show games, Spotify and activities on your profile.">
          <Toggle
            checked={settings.privacy.showActivity}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                privacy: { ...prev.privacy, showActivity: value },
              }))
            }
            label="Show activity"
          />
        </SettingsRow>
        <SettingsRow title="Read receipts" hint="Share when you have read a message.">
          <Toggle
            checked={settings.privacy.readReceipts}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                privacy: { ...prev.privacy, readReceipts: value },
              }))
            }
            label="Read receipts"
          />
        </SettingsRow>
      </div>
      <div className="editor-section">
        <SectionHead title="Requests" hint="Friend requests are checked against real local accounts." />
        <SettingsRow title="Direct messages" hint="Allow messages from people you have not added.">
          <Toggle
            checked={settings.privacy.allowDms}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, privacy: { ...prev.privacy, allowDms: value } }))
            }
            label="Allow direct messages"
          />
        </SettingsRow>
        <SettingsRow title="Friend requests" hint="Let other local accounts send you requests.">
          <Toggle
            checked={settings.privacy.allowFriendRequests}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                privacy: { ...prev.privacy, allowFriendRequests: value },
              }))
            }
            label="Allow friend requests"
          />
        </SettingsRow>
        <SettingsRow title="Friends in community" hint="Show friend-related hints in the community view.">
          <Toggle
            checked={settings.social.showFriendsInCommunity}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, social: { ...prev.social, showFriendsInCommunity: value } }))
            }
            label="Show friends in community"
          />
        </SettingsRow>
        <SettingsRow title="Friend online alerts" hint="Notify when a friend signs in.">
          <Toggle
            checked={settings.social.onlineAlerts}
            onChange={(value) =>
              setSettings((prev) => ({ ...prev, social: { ...prev.social, onlineAlerts: value } }))
            }
            label="Friend online alerts"
          />
        </SettingsRow>
      </div>
      <div className="editor-section">
        <SectionHead title="Streamer mode" hint="Masks your email and user ID in account screens." />
        <SettingsRow title="Enable streamer mode" hint="Sensitive fields display as dots while you stream.">
          <Toggle
            checked={settings.privacy.streamerMode}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                privacy: { ...prev.privacy, streamerMode: value },
              }))
            }
            label="Streamer mode"
          />
        </SettingsRow>
      </div>
      <div className="settings-footer-row">
        <button type="button" className="pill-btn" onClick={exportData}>
          <Icon name="download" size={15} /> Download my data
        </button>
        <span className="save-hint">Includes profiles, messages, settings and reward progress.</span>
      </div>
    </>
  )

  const warningsTab = () => {
    const restriction = accountRestriction(profile.restriction)
    const restricted = restriction.id !== 'none'
    const restrictedDate = profile.restrictedAt
      ? new Date(profile.restrictedAt).toLocaleString(
          settings.language === 'fr' ? 'fr-FR' : 'en-US',
          { dateStyle: 'medium', timeStyle: 'short' },
        )
      : ''
    return (
      <>
        <div className="settings-title-row">
          <div>
            <h2>Warnings</h2>
            <p className="settings-subtitle">Your account standing and moderation history.</p>
          </div>
          <span className={`standing-pill tone-${restriction.tone}`}>
            <Icon name={restricted ? 'warning' : 'checkCircle'} size={14} />{' '}
            {restricted ? restriction.label : 'Good standing'}
          </span>
        </div>
        <div className={`standing-card tone-${restriction.tone}`}>
          <span className="standing-icon">
            <Icon name={restricted ? 'warning' : 'shieldCheck'} size={30} />
          </span>
          <div>
            <h3>
              {restricted
                ? `${restriction.label} restriction on your account`
                : 'No warnings. No restrictions.'}
            </h3>
            <p>
              {restricted
                ? restriction.hint
                : 'This account has a clean record. DihSeek is a local client, so there is no moderation server watching your chats.'}
            </p>
            {restricted && profile.restrictionReason && (
              <p className="standing-reason">
                <strong>Note:</strong> {profile.restrictionReason}
              </p>
            )}
          </div>
        </div>
        <div className="editor-section">
          <SectionHead
            title="Moderation history"
            hint="Every real action appears here with a date and reason."
          />
          {restricted ? (
            <div className={`warning-row tone-${restriction.tone}`}>
              <span className="warning-row-icon">
                <Icon name={restriction.id === 'ban' ? 'ban' : 'warning'} size={17} />
              </span>
              <div className="warning-row-copy">
                <strong>{restriction.label}</strong>
                <span>{restrictedDate || 'Date not recorded'}</span>
                {profile.restrictionReason && <p>{profile.restrictionReason}</p>}
              </div>
              <span className={`dev-restriction-tag tone-${restriction.tone}`}>
                {restriction.short}
              </span>
            </div>
          ) : (
            <div className="warning-empty-row">
              <Icon name="checkCircle" size={18} />
              <span>Nothing to show — your record is empty.</span>
            </div>
          )}
        </div>
        <div className="editor-section">
          <SectionHead title="Community guidelines" hint="The short version of how to keep DihSeek pleasant." />
          <ul className="policy-list">
            <li>Be kind. Harassment and hate have no place here.</li>
            <li>Keep it legal. Do not share files you have no right to share.</li>
            <li>Respect privacy. Do not post someone else&apos;s personal information.</li>
            <li>No spam, scams, or fake engagement.</li>
          </ul>
        </div>
        <div className="settings-footer-row">
          <a className="pill-btn" href={`mailto:${SUPPORT_EMAIL}?subject=DihSeek%20account%20review`}>
            <Icon name="at" size={15} /> Contact support
          </a>
          <button type="button" className="text-btn" onClick={() => copyText(SUPPORT_EMAIL, 'Support email copied')}>
            Copy {SUPPORT_EMAIL}
          </button>
        </div>
      </>
    )
  }

  const voiceTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Voice &amp; Video</h2>
          <p className="settings-subtitle">Set up how you sound and how loud everyone else is.</p>
        </div>
        <button type="button" className="pill-btn" onClick={requestDevices}>
          <Icon name="mic" size={15} /> Allow devices
        </button>
      </div>

      <div className="voice-hero">
        <span className={`voice-icon ${micTesting ? 'is-live' : ''}`}>
          <Icon name="mic" size={26} />
        </span>
        <div>
          <strong>
            {audioInputs.find((device) => device.deviceId === settings.voice.inputDevice)?.label ||
              (settings.voice.inputDevice === 'default'
                ? 'System default microphone'
                : 'Selected microphone')}
          </strong>
          <span>
            {micTesting ? `Live input · ${micLevel}%` : 'Run a quick test to see your input level.'}
          </span>
          <div className="voice-meter">
            <span className="voice-meter-fill" style={{ width: `${micTesting ? micLevel : 0}%` }} />
          </div>
        </div>
        <button
          type="button"
          className={`pill-btn ${micTesting ? 'pill-danger' : 'pill-primary'}`}
          onClick={() => {
            setDeviceError('')
            setMicTesting((prev) => !prev)
          }}
        >
          {micTesting ? 'Stop test' : "Let's Check"}
        </button>
      </div>
      {deviceError && <p className="field-error">{deviceError}</p>}

      <div className="editor-section">
        <SectionHead title="Devices" hint="Pick the exact input, output and camera you want to use." />
        <label className="field">
          <span className="field-label">MICROPHONE</span>
          <select
            className="text-input"
            value={settings.voice.inputDevice}
            onChange={(event) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, inputDevice: event.target.value },
              }))
            }
          >
            <option value="default">System default</option>
            {audioInputs.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {deviceName(device, index, 'Microphone')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">SPEAKERS / HEADPHONES</span>
          <select
            className="text-input"
            value={settings.voice.outputDevice}
            onChange={(event) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, outputDevice: event.target.value },
              }))
            }
          >
            <option value="default">System default</option>
            {audioOutputs.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {deviceName(device, index, 'Output')}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span className="field-label">CAMERA</span>
          <select
            className="text-input"
            value={settings.voice.cameraDevice}
            onChange={(event) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, cameraDevice: event.target.value },
              }))
            }
          >
            <option value="default">System default</option>
            {videoInputs.map((device, index) => (
              <option key={device.deviceId} value={device.deviceId}>
                {deviceName(device, index, 'Camera')}
              </option>
            ))}
          </select>
        </label>
        <div className="voice-test-row">
          <button type="button" className="pill-btn" onClick={testSpeakers}>
            <Icon name="volume" size={15} /> Test speakers
          </button>
          <button
            type="button"
            className={`pill-btn ${cameraTesting ? 'pill-danger' : ''}`}
            onClick={() => setCameraTesting((prev) => !prev)}
          >
            <Icon name="video" size={15} /> {cameraTesting ? 'Stop camera' : 'Test camera'}
          </button>
        </div>
        {cameraTesting && (
          <div className="camera-preview">
            <video ref={videoPreviewRef} muted playsInline />
            <span>Camera preview stays on this device.</span>
          </div>
        )}
      </div>

      <div className="editor-section">
        <SectionHead title="Volume" hint="Saved now and used for voice tests and clips." />
        <div className="slider-row">
          <span>Input volume</span>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.voice.inputVolume}
            onChange={(event) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, inputVolume: Number(event.target.value) },
              }))
            }
          />
          <span className="slider-value">{settings.voice.inputVolume}%</span>
        </div>
        <div className="slider-row">
          <span>Output volume</span>
          <input
            type="range"
            min={0}
            max={100}
            value={settings.voice.outputVolume}
            onChange={(event) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, outputVolume: Number(event.target.value) },
              }))
            }
          />
          <span className="slider-value">{settings.voice.outputVolume}%</span>
        </div>
        <SettingsRow title="Noise suppression" hint="Reduce background noise automatically.">
          <Toggle
            checked={settings.voice.noiseSuppression}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, noiseSuppression: value },
              }))
            }
            label="Noise suppression"
          />
        </SettingsRow>
        <SettingsRow title="Echo cancellation" hint="Useful when you are not wearing headphones.">
          <Toggle
            checked={settings.voice.echoCancellation}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, echoCancellation: value },
              }))
            }
            label="Echo cancellation"
          />
        </SettingsRow>
        <SettingsRow title="Automatic input sensitivity" hint="Let the browser manage the microphone gain.">
          <Toggle
            checked={settings.voice.autoSensitivity}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, autoSensitivity: value },
              }))
            }
            label="Automatic input sensitivity"
          />
        </SettingsRow>
        <SettingsRow title="Push to talk" hint="When on, the mic indicator only opens while a shortcut is held.">
          <Toggle
            checked={settings.voice.pushToTalk}
            onChange={(value) =>
              setSettings((prev) => ({
                ...prev,
                voice: { ...prev.voice, pushToTalk: value },
              }))
            }
            label="Push to talk"
          />
        </SettingsRow>
      </div>

      <div className="settings-hint-card">
        <Icon name="headphones" size={18} />
        <p>
          Voice settings are stored locally. There is no voice server in this build — the test
          meter, speaker tone and camera preview all run in your browser.
        </p>
      </div>
    </>
  )

  const keybindsTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Keyboard shortcuts</h2>
          <p className="settings-subtitle">Click a shortcut, then press the new combination.</p>
        </div>
        <button
          type="button"
          className="pill-btn"
          onClick={() => {
            setSettings((prev) => ({ ...prev, keybinds: DEFAULT_SETTINGS.keybinds }))
            setKeyCapture(null)
            onNotify('Shortcuts reset to defaults')
          }}
        >
          <Icon name="refresh" size={15} /> Reset shortcuts
        </button>
      </div>
      <div className="keybind-list">
        {KEYBIND_ROWS.map((row) => {
          const binding = settings.keybinds[row.action]
          const capturing = keyCapture === row.action
          return (
            <div className={`keybind-row ${capturing ? 'is-capturing' : ''}`} key={row.action}>
              <span className="keybind-meta">
                <strong>{row.label}</strong>
                <span>{row.hint}</span>
              </span>
              <button
                type="button"
                className="keybind-capture"
                onClick={() => setKeyCapture(capturing ? null : row.action)}
              >
                {capturing ? (
                  <span className="keybind-waiting">Press keys… · Esc cancels</span>
                ) : (
                  binding.split('+').map((key) => <kbd key={key}>{key}</kbd>)
                )}
              </button>
            </div>
          )
        })}
      </div>
      <div className="settings-hint-card">
        <Icon name="keyboard" size={18} />
        <p>
          Shortcuts are global while DihSeek is focused. Browser and system shortcuts may take
          priority; if a combination does not work, try another one.
        </p>
      </div>
    </>
  )

  const devAccount = devTarget ? accounts[devTarget] : undefined
  const devGemBalance = devAccount
    ? gemBalances[devAccount.username.trim().toLowerCase()] ?? STARTING_GEMS
    : 0
  const devPremiumActive = Boolean(
    devAccount &&
      (devAccount.premium ||
        devAccount.username === 'founder' ||
        devAccount.userId === '000000000000000001' ||
        (devAccount.username === profile.username && isPremium)),
  )
  const currentDevRestriction: AccountRestriction = devAccount
    ? devAccount.restriction ?? (devAccount.banned ? 'ban' : 'none')
    : 'none'

  const lookupDeveloperAccount = (query = devQuery) => {
    const raw = query.replace(/^@/, '').trim()
    const normalized = raw.replace(/[\s-]+/g, '').toLowerCase()
    const digits = raw.replace(/\D/g, '')
    /* Accept pasted text that contains an @mention or a formatted user ID. */
    const atMatch = raw.match(/@([a-z0-9_.-]+)/i)
    const token = (atMatch?.[1] ?? raw.split(/\s+/)[0] ?? '').toLowerCase()
    if (!normalized) {
      onNotify('Enter a user ID or @username to look up.')
      return
    }
    const found = Object.values(accounts).find((account) => {
      const username = account.username.toLowerCase()
      const displayName = (account.displayName ?? '').toLowerCase()
      const userId = (account.userId ?? '').replace(/[\s-]+/g, '').toLowerCase()
      const userIdDigits = (account.userId ?? '').replace(/\D/g, '')
      return (
        username === raw.toLowerCase() ||
        username === token ||
        displayName === raw.toLowerCase() ||
        userId === normalized ||
        (digits.length >= 12 && userIdDigits === digits)
      )
    })
    if (!found) {
      setDevTarget(null)
      onNotify('No local account matches that user ID or username.')
      return
    }
    setDevTarget(found.username)
    setDevRestriction(found.restriction ?? (found.banned ? 'ban' : 'none'))
    setDevRestrictionReason(found.restrictionReason ?? found.banReason ?? '')
    onNotify(`Loaded @${found.username}`)
  }

  const pasteDeveloperQuery = async () => {
    if (!navigator.clipboard?.readText) {
      devQueryInput.current?.focus()
      onNotify('Clipboard access is unavailable — press Ctrl+V in the lookup box.')
      return
    }
    try {
      const text = await Promise.race([
        navigator.clipboard.readText(),
        new Promise<string>((_, reject) =>
          window.setTimeout(() => reject(new Error('clipboard timeout')), 1500),
        ),
      ])
      if (!text.trim()) {
        devQueryInput.current?.focus()
        onNotify('Clipboard is empty — press Ctrl+V in the lookup box.')
        return
      }
      setDevQuery(text.trim())
      lookupDeveloperAccount(text)
    } catch {
      devQueryInput.current?.focus()
      onNotify('Clipboard access is blocked — press Ctrl+V in the lookup box.')
    }
  }

  const applyDevRestriction = () => {
    if (!devAccount) return
    const username = devAccount.username
    const note = devRestrictionReason.trim()
    if (devRestriction === 'ban') {
      if (username === profile.username) {
        onNotify('You cannot restrict the account you are signed in with.')
        return
      }
      if (
        !window.confirm(
          `Ban @${username}? They will be blocked from signing in until unbanned.`,
        )
      ) {
        return
      }
      const stamp = new Date().toISOString()
      const reason = note
      onDeveloperUpdate(username, {
        restriction: 'ban',
        restrictionReason: reason,
        restrictedAt: stamp,
        banned: true,
        banReason: reason,
        bannedAt: stamp,
      })
      onNotify(`@${username} banned`)
      return
    }
    const stamp = devRestriction === 'none' ? undefined : new Date().toISOString()
    onDeveloperUpdate(username, {
      restriction: devRestriction,
      restrictionReason: devRestriction === 'none' ? '' : note,
      restrictedAt: stamp,
      banned: false,
      banReason: '',
      bannedAt: undefined,
    })
    onNotify(
      devRestriction === 'none'
        ? `Restrictions cleared for @${username}`
        : `@${username} set to ${accountRestriction(devRestriction).label}`,
    )
  }

  const grantDeveloperGems = () => {
    if (!devAccount) return
    const amount = Math.floor(Number(devGemAmount))
    if (!Number.isFinite(amount) || amount <= 0) {
      onNotify('Enter a whole number of gems greater than zero.')
      return
    }
    onDeveloperGrantGems(devAccount.username, amount)
    setDevGemAmount('')
  }

  const toggleDeveloperBadge = (badgeId: string) => {
    if (!devAccount || badgeId === 'premium') return
    const equipped = devAccount.badges ?? []
    const granted = devAccount.grantedBadges ?? equipped
    const hasBadge = granted.includes(badgeId) || equipped.includes(badgeId)
    const nextEquipped = hasBadge
      ? equipped.filter((id) => id !== badgeId)
      : [...equipped, badgeId]
    const nextGranted = hasBadge
      ? granted.filter((id) => id !== badgeId)
      : [...granted, badgeId]
    onDeveloperUpdate(devAccount.username, {
      badges: nextEquipped,
      grantedBadges: nextGranted,
    })
    onNotify(
      hasBadge
        ? `Badge revoked from @${devAccount.username}`
        : `Badge granted to @${devAccount.username}`,
    )
  }

  const adminTab = () => !isDeveloper ? (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Admin panel</h2>
          <p className="settings-subtitle">This area is reserved for DihSeek staff.</p>
        </div>
        <span className="dev-version">LOCKED</span>
      </div>
      <div className="dev-locked">
        <span className="dev-locked-icon">
          <Icon name="lock" size={22} />
        </span>
        <h3>Admin access required</h3>
        <p>
          Sign in with the founder account or the owner of DihSeek | 2026 to grant badges, add
          DihSeek+ access, or ban and unban local accounts.
        </p>
      </div>
    </>
  ) : (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Admin panel</h2>
          <p className="settings-subtitle">Grant badges and DihSeek+, or manage bans by user ID.</p>
        </div>
        <span className="dev-version">STAFF</span>
      </div>

      <div className="editor-section">
        <SectionHead
          title="Account tools"
          hint="Search by permanent user ID, @username or display name, or pick a local account below."
        />
        <div className="dev-lookup">
          <span className="dev-lookup-icon">
            <Icon name="search" size={16} />
          </span>
          <input
            ref={devQueryInput}
            className="text-input"
            value={devQuery}
            placeholder="@username, display name or 0000 0000 0000 0000 00"
            onChange={(event) => setDevQuery(event.target.value)}
            onPaste={(event) => {
              const text = event.clipboardData.getData('text')
              if (!text.trim()) return
              event.preventDefault()
              const next = text.trim()
              setDevQuery(next)
              lookupDeveloperAccount(next)
            }}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                lookupDeveloperAccount()
              }
            }}
            autoComplete="off"
            spellCheck={false}
            aria-label="User ID or username"
          />
          <button
            type="button"
            className="pill-btn"
            onClick={() => void pasteDeveloperQuery()}
            title="Paste from clipboard and look up"
          >
            <Icon name="copy" size={14} /> Paste
          </button>
          <button
            type="button"
            className="pill-btn pill-primary"
            onClick={() => lookupDeveloperAccount()}
          >
            <Icon name="search" size={14} /> Look up
          </button>
        </div>

        <div className="dev-account-picks">
          <span className="field-label">LOCAL ACCOUNTS · {Object.keys(accounts).length}</span>
          <div className="dev-account-pick-list" role="listbox" aria-label="Local accounts">
            {Object.values(accounts).map((account) => (
              <button
                key={account.username}
                type="button"
                role="option"
                aria-selected={account.username === devTarget}
                className={`dev-account-pick ${
                  account.username === devTarget ? 'is-selected' : ''
                }`}
                onClick={() => {
                  setDevQuery(account.username)
                  lookupDeveloperAccount(account.username)
                }}
              >
                <Avatar
                  name={account.displayName}
                  src={account.avatar || undefined}
                  size={28}
                  isSelf
                  frame={account.avatarFrame}
                />
                <span className="dev-account-pick-copy">
                  <strong>{account.displayName}</strong>
                  <span>@{account.username}</span>
                </span>
                {account.banned ? (
                  <Icon name="ban" size={12} />
                ) : account.premium || account.username === 'founder' ? (
                  <Icon name="crown" size={12} />
                ) : null}
              </button>
            ))}
          </div>
        </div>

        {devAccount ? (
          <div className="dev-target">
            <div className="dev-target-head">
              <Avatar
                name={devAccount.displayName}
                src={devAccount.avatar || undefined}
                size={46}
                isSelf
                frame={devAccount.avatarFrame}
              />
              <div className="dev-target-meta">
                <strong>{devAccount.displayName}</strong>
                <span>@{devAccount.username}</span>
                <button
                  type="button"
                  className="dev-target-id"
                  onClick={() => copyText(formatUserId(devAccount.userId ?? ''), 'User ID copied')}
                  title="Copy user ID"
                >
                  {formatUserId(devAccount.userId ?? '')} <Icon name="copy" size={11} />
                </button>
              </div>
              <div className="dev-target-status">
                <span className={`dev-status-chip ${devPremiumActive ? 'is-premium' : ''}`}>
                  <Icon name="crown" size={11} /> {devPremiumActive ? 'DIHSEEK+' : 'FREE'}
                </span>
                <span className={`dev-status-chip ${devAccount.banned ? 'is-banned' : ''}`}>
                  <Icon name="shield" size={11} /> {devAccount.banned ? 'BANNED' : 'ACTIVE'}
                </span>
                {devAccount.restriction &&
                  !['none', 'ban'].includes(devAccount.restriction) && (
                    <span
                      className={`dev-status-chip dev-restriction-chip tone-${
                        accountRestriction(devAccount.restriction).tone
                      }`}
                    >
                      <Icon name="warning" size={11} />{' '}
                      {accountRestriction(devAccount.restriction).short}
                    </span>
                  )}
              </div>
            </div>

            <div className="dev-actions">
              <button
                type="button"
                className={`pill-btn ${devAccount.premium ? 'pill-danger' : 'pill-primary'}`}
                onClick={() => {
                  const next = !devAccount.premium
                  onDeveloperUpdate(devAccount.username, {
                    premium: next,
                    ...(next
                      ? {}
                      : {
                          customBadge: { ...DEFAULT_PROFILE.customBadge! },
                          badges: (devAccount.badges ?? []).filter((id) => id !== 'premium'),
                          grantedBadges: (devAccount.grantedBadges ?? []).filter(
                            (id) => id !== 'premium',
                          ),
                        }),
                  })
                  onNotify(
                    next
                      ? `DihSeek+ granted to @${devAccount.username}`
                      : `DihSeek+ removed from @${devAccount.username}`,
                  )
                }}
              >
                <Icon name="crown" size={14} />{' '}
                {devAccount.premium ? 'Remove DihSeek+' : 'Grant DihSeek+'}
              </button>
              <button
                type="button"
                className={`pill-btn ${devAccount.banned ? '' : 'pill-danger'}`}
                onClick={() => {
                  if (devAccount.username === profile.username) {
                    onNotify('You cannot ban the account you are signed in with.')
                    return
                  }
                  if (devAccount.banned) {
                    onDeveloperUpdate(devAccount.username, {
                      banned: false,
                      banReason: '',
                      bannedAt: undefined,
                      restriction: 'none',
                      restrictionReason: '',
                      restrictedAt: undefined,
                    })
                    setDevRestriction('none')
                    setDevRestrictionReason('')
                    onNotify(`@${devAccount.username} unbanned`)
                    return
                  }
                  if (
                    !window.confirm(
                      `Ban @${devAccount.username}? They will be blocked from signing in until unbanned.`,
                    )
                  ) {
                    return
                  }
                  onDeveloperUpdate(devAccount.username, {
                    banned: true,
                    banReason: devRestrictionReason.trim(),
                    bannedAt: new Date().toISOString(),
                    restriction: 'ban',
                    restrictionReason: devRestrictionReason.trim(),
                    restrictedAt: new Date().toISOString(),
                  })
                  setDevRestriction('ban')
                  onNotify(`@${devAccount.username} banned`)
                }}
              >
                <Icon name={devAccount.banned ? 'checkCircle' : 'ban'} size={14} />{' '}
                {devAccount.banned ? 'Remove ban' : 'Ban account'}
              </button>
            </div>

            <div className="dev-gems">
              <div className="dev-gems-head">
                <span className="dev-gems-mark">
                  <span className="gem-mini" />
                </span>
                <div className="dev-gems-copy">
                  <span className="field-label">GEM WALLET</span>
                  <strong>{devGemBalance.toLocaleString('en-US')} gems</strong>
                </div>
                <span className="dev-gems-owner">@{devAccount.username}</span>
              </div>
              <div className="dev-gems-form">
                <input
                  className="text-input"
                  value={devGemAmount}
                  onChange={(event) =>
                    setDevGemAmount(event.target.value.replace(/[^\d]/g, ''))
                  }
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      grantDeveloperGems()
                    }
                  }}
                  inputMode="numeric"
                  placeholder="Enter any amount"
                  aria-label="Gems to grant"
                />
                <button
                  type="button"
                  className="pill-btn pill-primary"
                  onClick={grantDeveloperGems}
                >
                  <Icon name="gift" size={14} /> Grant gems
                </button>
              </div>
              <div className="dev-gems-quick">
                {[1000, 5000, 10000].map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    className="pill-btn"
                    onClick={() => setDevGemAmount(String(amount))}
                  >
                    +{amount.toLocaleString('en-US')}
                  </button>
                ))}
                <span>No cap. Grants land in the account's own wallet instantly.</span>
              </div>
            </div>

            <div className="dev-restriction">
              <div className="dev-restriction-head">
                <div>
                  <span className="field-label">RESTRICTION LEVEL</span>
                  <p>Set the account standing that developers should see across DihSeek.</p>
                </div>
                <span
                  className={`dev-restriction-current tone-${
                    accountRestriction(currentDevRestriction).tone
                  }`}
                >
                  <Icon name="shield" size={11} />{' '}
                  {accountRestriction(currentDevRestriction).label}
                </span>
              </div>
              <div
                className="dev-restriction-grid"
                role="radiogroup"
                aria-label="Restriction level"
              >
                {ACCOUNT_RESTRICTIONS.map((level) => {
                  const selected = devRestriction === level.id
                  const current = currentDevRestriction === level.id
                  return (
                    <button
                      key={level.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`dev-restriction-option tone-${level.tone} ${
                        selected ? 'is-selected' : ''
                      } ${current ? 'is-current' : ''}`}
                      onClick={() => setDevRestriction(level.id)}
                    >
                      <span className="dev-restriction-dot" />
                      <span className="dev-restriction-copy">
                        <strong>{level.label}</strong>
                        <span>{level.hint}</span>
                      </span>
                      {current && <span className="dev-restriction-tag">CURRENT</span>}
                    </button>
                  )
                })}
              </div>
              <label className="field dev-restriction-note">
                <span className="field-label">RESTRICTION NOTE · OPTIONAL</span>
                <input
                  className="text-input"
                  value={devRestrictionReason}
                  maxLength={80}
                  placeholder="Shown to the member and in their Warnings tab"
                  onChange={(event) => setDevRestrictionReason(event.target.value)}
                />
              </label>
              <div className="dev-restriction-actions">
                <button
                  type="button"
                  className="pill-btn pill-primary"
                  onClick={applyDevRestriction}
                >
                  <Icon name="check" size={14} /> Apply restriction
                </button>
                <span className="save-hint">
                  Choose “No restriction” to clear the account standing.
                </span>
              </div>
            </div>

            <div className="dev-badge-head">
              <span className="field-label">BADGE GRANTS</span>
              <span className="dev-badge-count">
                {
                  new Set(
                    [...(devAccount.badges ?? []), ...(devAccount.grantedBadges ?? [])].filter(
                      (id) => id !== 'premium',
                    ),
                  ).size
                }{' '}
                granted
              </span>
            </div>
            <div className="profile-badge-picker dev-badge-picker">
              {PROFILE_BADGES.filter((badge) => badge.id !== 'premium').map((badge) => {
                const selected =
                  (devAccount.grantedBadges ?? []).includes(badge.id) ||
                  (devAccount.badges ?? []).includes(badge.id)
                return (
                  <button
                    key={badge.id}
                    type="button"
                    className={`profile-badge-choice ${selected ? 'is-selected' : ''}`}
                    aria-pressed={selected}
                    onClick={() => toggleDeveloperBadge(badge.id)}
                  >
                    <BadgeMark badge={badge} size="sm" />
                    <span className="profile-badge-choice-copy">
                      <strong>{badge.label}</strong>
                      <span>{badge.hint}</span>
                    </span>
                    <span className="profile-badge-choice-check">
                      {selected ? <Icon name="check" size={13} /> : <Icon name="plus" size={13} />}
                    </span>
                  </button>
                )
              })}
            </div>
            <p className="profile-tag-hint">
              The DihSeek+ badge unlocks automatically with the DihSeek+ entitlement above; the
              other badges are granted and equipped immediately.
            </p>
          </div>
        ) : (
          <div className="dev-empty">
            <span className="dev-empty-icon">
              <Icon name="users" size={20} />
            </span>
            <div>
              <strong>No account loaded</strong>
              <span>
                Paste a user ID or @username above, or pick a local account, then press Look up.
                User IDs are permanent — the current one is on your profile card in developer
                mode.
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  )

  const devDiagnostics = () => (
    <>
      <div className="dev-grid">
        <div className="dev-stat">
          <span>BUILD</span>
          <strong>DihSeek {APP_VERSION}</strong>
        </div>
        <div className="dev-stat">
          <span>STORAGE</span>
          <strong>{storageFootprint()}</strong>
        </div>
        <div className="dev-stat">
          <span>MEDIA</span>
          <strong>IndexedDB</strong>
        </div>
        <div className="dev-stat">
          <span>ACCOUNTS</span>
          <strong>{Object.keys(accounts).length}</strong>
        </div>
      </div>
      <div className="settings-hint-card">
        <Icon name="code" size={18} />
        <p>
          This build runs on React + Vite. Profiles, messages and settings live in{' '}
          <code className="md-code">localStorage</code>; uploaded media lives in{' '}
          <code className="md-code">IndexedDB</code>.
        </p>
      </div>
      <div className="settings-footer-row">
        <button
          type="button"
          className="pill-btn"
          onClick={() =>
            copyText(
              JSON.stringify(
                {
                  app: 'DihSeek',
                  version: APP_VERSION,
                  userAgent: navigator.userAgent,
                  language: navigator.language,
                  accounts: Object.keys(accounts),
                  storage: storageFootprint(),
                  media: 'IndexedDB',
                },
                null,
                2,
              ),
              'Diagnostics copied',
            )
          }
        >
          <Icon name="copy" size={15} /> Copy diagnostics
        </button>
        <button type="button" className="pill-btn" onClick={exportData}>
          <Icon name="download" size={15} /> Export data
        </button>
        <button
          type="button"
          className="pill-btn"
          onClick={() => {
            if (!window.confirm('Clear chat history? Profiles and settings stay.')) return
            try {
              localStorage.removeItem('dihseek.messages.v3')
            } catch {
              /* unavailable */
            }
            window.location.reload()
          }}
        >
          <Icon name="trash" size={15} /> Clear chats
        </button>
        <button type="button" className="pill-btn pill-danger" onClick={clearAllData}>
          <Icon name="trash" size={15} /> Clear all local data
        </button>
      </div>
    </>
  )

  const developerTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Developer</h2>
          <p className="settings-subtitle">
            Build details and local tools. Developer mode is available to everyone.
          </p>
        </div>
        <span className="dev-version">v{APP_VERSION}</span>
      </div>
      <SettingsRow
        title="Developer mode"
        hint="Shows extra IDs in profile cards and a live build badge."
      >
        <Toggle
          checked={settings.devMode}
          onChange={(value) => setSettings((prev) => ({ ...prev, devMode: value }))}
          label="Developer mode"
        />
      </SettingsRow>
      {devDiagnostics()}
      <div className="settings-hint-card">
        <Icon name="shield" size={18} />
        <p>
          Account tools — badge grants, DihSeek+ access and bans — live in the{' '}
          <strong>Admin panel</strong>, available to the founder and the owner of DihSeek | 2026.
        </p>
      </div>
    </>
  )

  const infoTab = () => (
    <>
      <div className="settings-title-row">
        <div>
          <h2>Info</h2>
          <p className="settings-subtitle">About this build and how to reach support.</p>
        </div>
      </div>
      <div className="info-hero-card">
        <LogoMark size={64} className="info-logo" />
        <div>
          <h2>DihSeek | 2026</h2>
          <p>Version {APP_VERSION} · React, TypeScript and CSS.</p>
          <span className="info-build">Local-first desktop-style client</span>
        </div>
      </div>
      <div className="info-grid">
        <a className="info-tile" href={WEBSITE_URL} target="_blank" rel="noreferrer">
          <span className="info-tile-icon">
            <Icon name="globe" size={20} />
          </span>
          <strong>Website</strong>
          <span>dihseek.app</span>
        </a>
        <a className="info-tile" href={`mailto:${SUPPORT_EMAIL}`}>
          <span className="info-tile-icon">
            <Icon name="at" size={20} />
          </span>
          <strong>Support</strong>
          <span>{SUPPORT_EMAIL}</span>
        </a>
        <button
          type="button"
          className="info-tile"
          onClick={() => copyText(SUPPORT_EMAIL, 'Support email copied')}
        >
          <span className="info-tile-icon">
            <Icon name="copy" size={20} />
          </span>
          <strong>Copy support email</strong>
          <span>Paste it anywhere</span>
        </button>
        <button type="button" className="info-tile" onClick={exportData}>
          <span className="info-tile-icon">
            <Icon name="download" size={20} />
          </span>
          <strong>Download data</strong>
          <span>JSON backup of this device</span>
        </button>
      </div>
      <div className="info-links-row">
        <a className="text-btn" href={WEBSITE_URL} target="_blank" rel="noreferrer">
          Website
        </a>
        <span>·</span>
        <a className="text-btn" href={`mailto:${SUPPORT_EMAIL}`}>
          Contact
        </a>
        <span>·</span>
        <span className="info-copy">© 2026 DihSeek. A custom Discord-style client.</span>
      </div>
      <div className="settings-hint-card">
        <Icon name="info" size={18} />
        <p>
          DihSeek is a self-contained local app. There are no bots, no fake members, and no
          hidden network calls. Every account and message in this install belongs to you.
        </p>
      </div>
    </>
  )

  const content: Record<SettingsTab, () => ReactNode> = {
    profile: profileTab,
    plus: plusTab,
    account: accountTab,
    accounts: accountsTab,
    'profile-card': profileCardTab,
    privacy: privacyTab,
    warnings: warningsTab,
    voice: voiceTab,
    appearance: appearanceTab,
    keybinds: keybindsTab,
    developer: developerTab,
    admin: adminTab,
    info: infoTab,
  }

  return (
    <div
      className={`modal-overlay settings-overlay ${closing ? 'is-closing' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="User settings"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <div className="settings-modal">
        <aside className="settings-nav">
          <div className="settings-nav-user">
            <Avatar
              name={profile.displayName}
              src={profile.avatar || undefined}
              size={42}
              status={profile.status}
              showStatus
              ring
              isSelf
              frame={profile.avatarFrame}
            />
            <div>
              <strong>
                <NameText
                  name={profile.displayName}
                  style={profile.nameStyle}
                  animate={profile.nameStyle.animate && isPremium}
                />
              </strong>
              <span>@{profile.username}</span>
            </div>
          </div>

          <div className="settings-nav-scroll">
            <div className="settings-nav-label">LOGGED IN AS</div>
            <div className="settings-nav-self">
              <span className={`status-dot status-${profile.status}`} /> {profile.username} —{' '}
              {STATUS_LABEL[profile.status]}
            </div>

            {NAV_GROUPS.map((group) => {
              const items = group.items.filter(
                (item) => item.id !== 'admin' || isDeveloper,
              )
              if (items.length === 0) return null
              return (
                <div className="settings-nav-group" key={group.label}>
                  <div className="settings-nav-label">{group.label}</div>
                  {items.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={`settings-nav-item ${tab === item.id ? 'is-active' : ''}`}
                      onClick={() => setTab(item.id)}
                    >
                      <Icon name={item.icon} size={17} />
                      <span>{item.label}</span>
                      {item.dot && <span className="nav-dot" />}
                    </button>
                  ))}
                </div>
              )
            })}

            <div className="settings-nav-group">
              <button
                type="button"
                className={`settings-nav-item ${tab === 'info' ? 'is-active' : ''}`}
                onClick={() => setTab('info')}
              >
                <Icon name="info" size={17} />
                <span>Info</span>
              </button>
            </div>
          </div>

          <div className="settings-nav-foot">DihSeek 2026 · v{APP_VERSION}</div>
        </aside>

        <div className="settings-main">
          <button
            type="button"
            className="settings-close"
            onClick={requestClose}
            aria-label="Close settings"
          >
            <Icon name="close" size={16} />
            <span>ESC</span>
          </button>
          <div className="settings-scroll" ref={scrollRef}>
            {content[tab]()}
          </div>
        </div>
      </div>
    </div>
  )
}
