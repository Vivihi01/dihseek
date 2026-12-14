export type StatusId = 'online' | 'idle' | 'dnd' | 'offline'

export type NameEffect = 'slide' | 'pulse' | 'glow'

export type NameEffectSpeed = 'slow' | 'normal' | 'fast'

export type NameFont =
  | 'default'
  | 'display'
  | 'serif'
  | 'mono'
  | 'rounded'
  | 'condensed'
  | 'custom'

export type NameStyle = {
  from: string
  via: string
  to: string
  animate: boolean
  effect?: NameEffect
  speed?: NameEffectSpeed
  font?: NameFont
}

export type ProfileBackdropMode = 'preset' | 'solid' | 'gradient'

export type ProfileBackdrop = {
  mode: ProfileBackdropMode
  color: string
  color2: string
}

export type AvatarFrameId =
  | 'none'
  | 'aurora-veil'
  | 'solar-phoenix'
  | 'winter-spark'
  | 'sakura-bloom'
  | 'storm-dragon'
  | 'snowy-wreath'
  | 'arctic-wolf'
  | 'ocean-tide'
  | 'toxic-bloom'
  | 'honey-garden'
  | 'cyber-pulse'
  | 'vaporwave-sunset'
  | 'cosmic-orbit'
  | 'neon-matrix'
  | 'soundwave'
  | 'crystal-frost'
  | 'phantom-flame'
  | 'royal-crown'
  | 'ronin-blade'
  | 'magma-rift'
  | 'angel-halo'
  | 'cloud-nine'
  | 'combat-ready'
  | 'green-arena'
  | 'thunder-lion'
  | 'star-guardian'
  | 'frost-skull'
  | 'celestial-fox'
  | 'pixel-love'
  | 'sakura-blossom'
  | 'crimson-rose'
  | 'steel-chain'
  | 'diamond-elite'
  | 'lunar-eclipse'
  | 'butterfly-dream'
  | 'clockwork'
  | 'shadow-cat'
  /* Creator collection */
  | 'crimson-shrine'
  | 'kitsune-ward'
  | 'azure-dragon'
  | 'moonlit-dream'
  | 'lantern-festival'
  | 'nocturne-thorns'
  | 'bamboo-grove'
  | 'oni-ember'
  | 'frost-fox'
  | 'tidebreaker'
  | 'arcane-orbit'
  | 'rose-garden'
  | 'runestone'
  | 'ember-phoenix'
  | 'glacier-crown'
  | 'seraph-wings'
  | 'hyperlink'
  | 'soul-chain'
  | 'night-wing'
  | 'wildwood-bloom'
  | 'aegis-laurel'
  | 'ion-drift'
  | 'orbital-ring'
  | 'iron-snare'
  | 'encrypted-chain'
  | 'worldline'
  | 'codebreaker'
  | 'sentinel-crest'
  | 'plasma-veil'
  | 'chrome-circuit'
  | 'data-stack'
  | 'holo-atlas'
  | 'biometric'
  | 'deep-space'
  | 'modular-core'
  | 'bassline'
  | 'target-lock'
  | 'secure-core'
  | 'violet-static'
  | 'circuit-bloom'
  | 'obsidian-bramble'
  | 'cloud-wolf'
  | 'blossom-wreath'
  | 'oni-shade'
  | 'gilded-moon'
  | 'maple-ronin'
  | 'frozen-shrine'
  | 'nebula-halo'
  | 'crowned-wings'
  | 'night-rose'
  | 'azure-butterfly'
  | 'grim-chain'
  | 'golden-dragon'
  | 'emerald-ivy'
  | 'crimson-butterfly'
  | 'silver-cloud'
  | 'amethyst-shards'
  | 'rosewing'
  | 'celestial-tide'
  | 'midnight-lotus'

export type ProfileCustomBadge = {
  enabled: boolean
  label: string
  glyph: string
  color: string
  /** Optional uploaded logo shown inside the badge shape. */
  logo?: string
  /** Shown in the profile badge window. */
  description?: string
}

export type AccountRestriction =
  | 'none'
  | 'no-offense'
  | 'advertisement'
  | 'limited'
  | 'extra-limited'
  | 'restricted'
  | 'ban'

export type Profile = {
  displayName: string
  username: string
  /** Permanent, user-facing identity. Never derived from the editable username. */
  userId: string
  tag: string
  pronouns: string
  about: string
  avatar: string
  avatarFrame: AvatarFrameId
  banner: string
  bannerPreset: string
  profileBackdrop: ProfileBackdrop
  accent: string
  nameStyle: NameStyle
  status: StatusId
  badges: string[]
  /** Badges the account has unlocked. Equipped badges are stored in `badges`. */
  grantedBadges: string[]
  customBadge?: ProfileCustomBadge
  /** DihSeek+ unlocks frames, animated name/PFP, custom badge and extra accounts. */
  premium: boolean
  /** Granted by a developer; blocks sign-in until lifted. */
  banned: boolean
  banReason?: string
  bannedAt?: string
  /** Developer-issued account restriction. Bans are represented by `ban`. */
  restriction?: AccountRestriction
  restrictionReason?: string
  restrictedAt?: string
  serverTag?: string
  memberSince: string
  email: string
  passwordHash: string
  twoFactor: boolean
  spotify: string
  games: string[]
  customFontName: string
  customFontData: string
  connections: Record<string, string>
  twoFactorCode: string
}

export type SignInResult = {
  ok: boolean
  error?: string
  needPassword?: boolean
  needCode?: boolean
}

export type WallpaperPreset =
  | 'none'
  | 'frost'
  | 'aurora'
  | 'neon'
  | 'space'
  | 'carbon'
  | 'custom'

export type WallpaperSettings = {
  preset: WallpaperPreset
  customUrl: string
  blur: number
  dim: number
  scale: number
  snow: boolean
}

export type ThemeId = 'dark' | 'gray' | 'glass' | 'discord' | 'crimson'
export type LanguageId = 'en' | 'fr'
export type AccentMode = 'default' | 'solid' | 'soft' | 'history'

export type VoiceSettings = {
  inputDevice: string
  outputDevice: string
  cameraDevice: string
  inputVolume: number
  outputVolume: number
  noiseSuppression: boolean
  echoCancellation: boolean
  autoSensitivity: boolean
  pushToTalk: boolean
}

export type ChatSettings = {
  showTimestamps: boolean
  enterToSend: boolean
  inlineImages: boolean
  compactMode: boolean
}

export type PrivacySettings = {
  streamerMode: boolean
  allowDms: boolean
  allowFriendRequests: boolean
  readReceipts: boolean
  showOnlineStatus: boolean
  showActivity: boolean
}

export type KeybindAction =
  | 'energySaver'
  | 'openSettings'
  | 'openFriends'
  | 'toggleMute'
  | 'saveClip'

export type Keybinds = Record<KeybindAction, string>

export type GlowColor = 'accent' | 'blue' | 'purple' | 'green' | 'red' | 'orange'

export type AppSettings = {
  wallpaper: WallpaperSettings
  accent: string
  /** DihSeek+ full-app background tint. Empty string keeps the theme default. */
  appBackground: string
  reduceMotion: boolean
  theme: ThemeId
  language: LanguageId
  fontSize: number
  energySaver: boolean
  glowCards: boolean
  glowColor: GlowColor
  accentMode: AccentMode
  accentHistory: string[]
  voice: VoiceSettings
  chat: ChatSettings
  privacy: PrivacySettings
  devMode: boolean
  keybinds: Keybinds
  clipsFolder: string
  social: {
    showFriendsInCommunity: boolean
    onlineAlerts: boolean
  }
}

export type ServerRoleBadge = {
  enabled: boolean
  label: string
  icon?: string
}

export type RoleMentionAccess = 'everyone' | 'managers' | 'nobody'

export type ServerPermissionKey =
  | 'serverSettings'
  | 'security'
  | 'manageChannels'
  | 'manageRoles'
  | 'assignRoles'
  | 'members'
  | 'kickMembers'
  | 'banMembers'
  | 'timeoutMembers'
  | 'bypassSlowmode'
  | 'mentionEveryone'
  | 'webhook'
  | 'voiceMove'
  | 'delete'
  | 'administrator'

export type ServerPermissions = Partial<Record<ServerPermissionKey, boolean>>

export type ServerRole = {
  id: string
  name: string
  color: string
  style?: NameStyle | null
  badge?: ServerRoleBadge | null
  hoist: boolean
  mentionable: boolean
  /** Who is allowed to tag this role with @role. Defaults to everyone when mentionable. */
  mentionAccess?: RoleMentionAccess
  /** Granular server permissions chosen by the server owner. */
  permissions?: ServerPermissions
  manage?: boolean
  owner?: boolean
  default?: boolean
}

export type ServerTag = {
  enabled: boolean
  label: string
  glyph?: string
  color?: string
  icon?: string
}

export type ServerMember = {
  username: string
  roleIds: string[]
  nickname?: string
  joinedAt: string
}

export type ServerSound = {
  id: string
  name: string
  src: string
  duration?: number
  addedAt: string
}

export type ServerGif = {
  id: string
  name: string
  src: string
  addedAt: string
}

export type ServerEmoji = {
  id: string
  name: string
  src: string
  addedAt: string
}

export type Server = {
  id: string
  name: string
  tag: string
  description: string
  glyph: string
  accent: string
  icon?: string
  banner?: string
  ownerUsername: string
  createdAt: string
  inviteCode: string
  builtin?: boolean
  profileTag?: ServerTag
  categories: ChannelCategory[]
  roles: ServerRole[]
  members: ServerMember[]
  sounds?: ServerSound[]
  gifs?: ServerGif[]
  emojis?: ServerEmoji[]
}

export type MemberServerRole = {
  serverId: string
  serverName: string
  serverTag: string
  role: ServerRole
}

export type MemberServerTag = {
  key: string
  serverId: string
  serverName: string
  label: string
  glyph: string
  accent: string
  icon?: string
  roleId?: string
  roleName?: string
}

export type Member = {
  id: string
  userId?: string
  name: string
  username: string
  role: string
  roleColor: string
  roleId?: string
  roleStyle?: NameStyle | null
  /** Server members use their role styling; global views keep personal styles. */
  nameScope?: 'server' | 'global'
  roleHoist?: boolean
  roles?: ServerRole[]
  serverRoles?: MemberServerRole[]
  serverTags?: MemberServerTag[]
  badges: string[]
  customBadge?: ProfileCustomBadge
  premium?: boolean
  status: StatusId
  about?: string
  activity?: string
  hue: number
  avatar?: string
  avatarFrame?: AvatarFrameId
  banner?: string
  bannerPreset?: string
  profileBackdrop?: ProfileBackdrop
  nameStyle?: NameStyle
  memberSince?: string
  games?: string[]
  isSelf?: boolean
}

export type ChannelKind = 'text' | 'voice' | 'post'

export type ChannelPermission =
  | 'view'
  | 'manageChannel'
  | 'managePermissions'
  | 'manageWebhooks'
  | 'send'
  | 'sendInThreads'
  | 'createPublicThreads'
  | 'createPrivateThreads'
  | 'embedLinks'
  | 'attach'
  | 'addReactions'
  | 'externalEmoji'
  | 'mentionEveryone'
  | 'manageMessages'
  | 'pinMessages'
  | 'readHistory'
  | 'sendTts'
  | 'sendVoiceMessages'
  | 'bypassSlowmode'
  | 'connect'
  | 'speak'
  | 'video'
  | 'useActivities'
  | 'useSoundboard'
  | 'useExternalSounds'
  | 'prioritySpeaker'
  | 'muteMembers'
  | 'deafenMembers'
  | 'moveMembers'
  | 'voiceStatus'
  | 'createEvents'
  | 'manageEvents'

export type ChannelPermissionSetting = 'allow' | 'deny'

export type ChannelPermissionOverride = {
  roleId: string
  permissions: Partial<Record<ChannelPermission, ChannelPermissionSetting>>
}

export type Channel = {
  id: string
  label: string
  emoji: string
  kind?: ChannelKind
  permissionOverrides?: ChannelPermissionOverride[]
}

export type ChannelCategory = {
  id: string
  label: string
  channels: Channel[]
}

export type Reaction = {
  /** Unicode glyph, or `:name:` for a server emoji. */
  emoji: string
  count: number
  mine?: boolean
  /** Local account usernames that picked this reaction. */
  users?: string[]
  /** Present when this reaction uses an emoji uploaded by the server. */
  custom?: { name: string; src: string }
}

export type VoiceParticipant = {
  peerId: string
  username: string
  name: string
  avatar?: string
  avatarFrame?: AvatarFrameId
  hue: number
  muted: boolean
  deafened: boolean
  speaking: boolean
  sharing: boolean
  isSelf?: boolean
  screenStream?: MediaStream | null
}

export type ChatMessage = {
  id: string
  authorId: string
  time: string
  content: string
  replyTo?: { author: string; snippet: string }
  reactions?: Reaction[]
  sticker?: string
  pinned?: boolean
  /** Deleted messages stay in storage so staff can still review the original. */
  deleted?: boolean
  deletedAt?: string
  deletedBy?: string
}

export type ViewId = 'community' | 'friends' | 'teammates'

export type DmConversationSummary = {
  threadId: string
  username: string
  displayName: string
  avatar: string
  avatarFrame: AvatarFrameId
  preview: string
  time: string
  count: number
  unread: number
  sortKey: number
}

export type ActivityStats = {
  date: string
  messages: number
  channels: string[]
  minutes: number
}
