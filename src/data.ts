import type {
  AccountRestriction,
  AppSettings,
  AvatarFrameId,
  ChannelCategory,
  ChatMessage,
  GlowColor,
  Member,
  NameEffectSpeed,
  NameStyle,
  Profile,
  ProfileBackdrop,
  WallpaperPreset,
} from './types'
import adminBadgeArt from './assets/badges/admin.png'
import adminPanelBadgeArt from './assets/badges/admin-panel.png'
import botBadgeArt from './assets/badges/bot.png'
import communityBadgeArt from './assets/badges/community.png'
import founderBadgeArt from './assets/badges/founder.png'
import managerBadgeArt from './assets/badges/manager.png'
import modBadgeArt from './assets/badges/mod.png'
import ogBadgeArt from './assets/badges/og.png'
import plusBadgeArt from './assets/badges/dihseek-plus.png'
import cs2Art from './assets/games/cs2.jpg'
import fortniteArt from './assets/games/fortnite.jpg'
import minecraftArt from './assets/games/minecraft.jpg'
import lolArt from './assets/games/lol.jpg'
import rocketLeagueArt from './assets/games/rl.jpg'
import overwatchArt from './assets/games/overwatch.jpg'
import valorantArt from './assets/games/valorant.jpg'
import cyberpunkArt from './assets/games/cyberpunk.jpg'

export const ROLE_COLORS: Record<string, string> = {
  BOT: '#7aa2ff',
  FOUNDER: '#ff5c6c',
  'CO-FOUNDER': '#ff8a5c',
  MANAGER: '#ffb020',
  ADMIN: '#ff6b9d',
  SUPPORTER: '#4cc9f0',
  'DIHSEEK++': '#c084fc',
  'DIHSEEK+': '#7dd3fc',
  FRKS: '#4ade80',
  DSGK: '#e2e8f0',
  MEMBER: '#ffffff',
}

export const ROLE_ORDER = [
  'BOT',
  'FOUNDER',
  'CO-FOUNDER',
  'MANAGER',
  'ADMIN',
  'SUPPORTER',
  'DIHSEEK++',
  'DIHSEEK+',
  'FRKS',
  'DSGK',
  'MEMBER',
]

export const MEMBERS: Member[] = []

export const CURRENT_USER_ID = '0000 0001'

export const ACCOUNT_RESTRICTIONS: {
  id: AccountRestriction
  label: string
  short: string
  hint: string
  tone: 'clear' | 'notice' | 'limited' | 'severe'
}[] = [
  {
    id: 'none',
    label: 'No restriction',
    short: 'CLEAR',
    hint: 'Normal access. Nothing is limited.',
    tone: 'clear',
  },
  {
    id: 'no-offense',
    label: 'No offense',
    short: 'NOTICE',
    hint: 'A logged warning. Chat stays available.',
    tone: 'notice',
  },
  {
    id: 'advertisement',
    label: 'Advertisement',
    short: 'ADVERT',
    hint: 'A logged advertising notice. Chat stays available.',
    tone: 'notice',
  },
  {
    id: 'limited',
    label: 'Limited',
    short: 'LIMITED',
    hint: 'Account marked as limited. Chat stays available.',
    tone: 'limited',
  },
  {
    id: 'extra-limited',
    label: 'Extra limited',
    short: 'EXTRA',
    hint: 'Direct messages are disabled.',
    tone: 'limited',
  },
  {
    id: 'restricted',
    label: 'Restricted',
    short: 'RESTRICTED',
    hint: 'Sending messages is disabled.',
    tone: 'severe',
  },
  {
    id: 'ban',
    label: 'Ban',
    short: 'BANNED',
    hint: 'Sign-in is blocked until a developer lifts the ban.',
    tone: 'severe',
  },
]

export function accountRestriction(
  id: AccountRestriction | undefined,
): (typeof ACCOUNT_RESTRICTIONS)[number] {
  return ACCOUNT_RESTRICTIONS.find((entry) => entry.id === id) ?? ACCOUNT_RESTRICTIONS[0]
}

export const DEFAULT_PROFILE: Profile = {
  displayName: 'You',
  username: 'you',
  userId: '',
  tag: '',
  pronouns: '',
  about: '',
  avatar: '',
  avatarFrame: 'none',
  banner: '',
  bannerPreset: 'ember',
  profileBackdrop: {
    mode: 'preset',
    color: '#2b2d31',
    color2: '#1e1f22',
  },
  accent: '#b5bac1',
  nameStyle: {
    from: '#ffffff',
    via: '#b5bac1',
    to: '#ffffff',
    animate: false,
    effect: 'slide',
    font: 'default',
  },
  status: 'dnd',
  badges: [],
  grantedBadges: [],
  customBadge: {
    enabled: false,
    label: 'DIHSEEK+',
    glyph: '◆',
    color: '#b5bac1',
    logo: '',
    description: 'A custom badge made by this DihSeek+ member.',
  },
  premium: false,
  banned: false,
  restriction: 'none',
  restrictionReason: '',
  restrictedAt: '',
  memberSince: 'December 8, 2026',
  email: '',
  passwordHash: '',
  twoFactor: false,
  spotify: '',
  games: [],
  customFontName: '',
  customFontData: '',
  connections: {},
  twoFactorCode: '',
}

export const APP_VERSION = '0.66.0'

/** Local profiles kept on one device: 2 casual, up to 8 with DihSeek+. */
export const LOCAL_ACCOUNT_LIMIT_FREE = 2
export const LOCAL_ACCOUNT_LIMIT_PLUS = 8

export function localAccountLimit(premium: boolean): number {
  return premium ? LOCAL_ACCOUNT_LIMIT_PLUS : LOCAL_ACCOUNT_LIMIT_FREE
}

export const SUPPORT_EMAIL = 'support@dihseek.app'
export const WEBSITE_URL = 'https://dihseek.app'
export const PROFILE_LINK = 'https://dihseek.app/'

export const CONNECTED_SERVICES: { id: string; name: string; icon: string; hint: string }[] = [
  { id: 'steam', name: 'Steam', icon: '🎮', hint: 'Show your Steam profile' },
  { id: 'riot', name: 'Riot Games', icon: '⚔️', hint: 'League and VALORANT' },
  { id: 'xbox', name: 'Xbox', icon: '🟢', hint: 'Xbox gamertag' },
  { id: 'playstation', name: 'PlayStation', icon: '🔵', hint: 'PSN online ID' },
  { id: 'spotify', name: 'Spotify', icon: '🎧', hint: 'Now playing on your profile' },
]

export const GLOW_COLORS: { id: GlowColor; label: string; hex: string }[] = [
  { id: 'accent', label: 'Accent', hex: '#b5bac1' },
  { id: 'blue', label: 'Steel', hex: '#8e9299' },
  { id: 'purple', label: 'Ash', hex: '#6b6f76' },
  { id: 'green', label: 'Slate', hex: '#4e5058' },
  { id: 'red', label: 'Crimson', hex: '#dc2626' },
  { id: 'orange', label: 'Ember', hex: '#991b1b' },
]

export function glowColorHex(color: GlowColor, accent: string): string {
  if (color === 'accent') return accent
  return GLOW_COLORS.find((entry) => entry.id === color)?.hex ?? accent
}

export const DEFAULT_SETTINGS: AppSettings = {
  wallpaper: {
    preset: 'none',
    customUrl: '',
    blur: 0,
    dim: 20,
    scale: 105,
    snow: true,
  },
  accent: '#4e5058',
  appBackground: '',
  reduceMotion: false,
  theme: 'discord',
  language: 'en',
  fontSize: 13,
  energySaver: true,
  glowCards: false,
  glowColor: 'accent',
  accentMode: 'default',
  accentHistory: [],
  voice: {
    inputDevice: 'default',
    outputDevice: 'default',
    cameraDevice: 'default',
    inputVolume: 80,
    outputVolume: 100,
    noiseSuppression: true,
    echoCancellation: true,
    autoSensitivity: true,
    pushToTalk: false,
  },
  chat: {
    showTimestamps: true,
    enterToSend: true,
    inlineImages: true,
    compactMode: false,
  },
  privacy: {
    streamerMode: false,
    allowDms: true,
    allowFriendRequests: true,
    readReceipts: true,
    showOnlineStatus: true,
    showActivity: true,
  },
  devMode: false,
  keybinds: {
    energySaver: 'Ctrl+E',
    openSettings: 'Ctrl+S',
    openFriends: 'Ctrl+D',
    toggleMute: 'Ctrl+Q',
    saveClip: 'Ctrl+T',
  },
  clipsFolder: 'Videos\\DihSeek Clips',
  social: {
    showFriendsInCommunity: true,
    onlineAlerts: true,
  },
}

export const NAME_PRESETS: {
  id: string
  label: string
  colors: [string, string, string]
}[] = [
  { id: 'aurora', label: 'Aurora', colors: ['#34d399', '#22d3ee', '#a78bfa'] },
  { id: 'frost', label: 'Frost', colors: ['#e0f2fe', '#7dd3fc', '#818cf8'] },
  { id: 'ember', label: 'Ember', colors: ['#fca5a5', '#f97316', '#ef4444'] },
  { id: 'cyber', label: 'Cyber', colors: ['#4cc9f0', '#7b61ff', '#f72585'] },
  { id: 'gold', label: 'Gold', colors: ['#fef3c7', '#fbbf24', '#f97316'] },
  { id: 'candy', label: 'Candy', colors: ['#f9a8d4', '#c084fc', '#60a5fa'] },
  { id: 'toxic', label: 'Toxic', colors: ['#bef264', '#22c55e', '#06b6d4'] },
  { id: 'mono', label: 'Moonlight', colors: ['#ffffff', '#dbeafe', '#93c5fd'] },
]

export const NAME_EFFECTS: { id: 'slide' | 'pulse' | 'glow'; label: string; hint: string }[] = [
  { id: 'slide', label: 'Gradient slide', hint: 'Colors rotate across the name.' },
  { id: 'pulse', label: 'Pulse', hint: 'Colors gently fade and glow.' },
  { id: 'glow', label: 'Neon glow', hint: 'A soft halo around the letters.' },
]

export const NAME_EFFECT_SPEEDS: {
  id: NameEffectSpeed
  label: string
  hint: string
}[] = [
  { id: 'slow', label: 'Slow', hint: '8.4s sweep' },
  { id: 'normal', label: 'Normal', hint: '4.2s sweep' },
  { id: 'fast', label: 'Fast', hint: '2.2s sweep' },
]

export const FONT_OPTIONS: { id: string; label: string; hint: string }[] = [
  { id: 'default', label: 'Inter', hint: 'Clean and neutral' },
  { id: 'display', label: 'Display', hint: 'Bold and editorial' },
  { id: 'serif', label: 'Serif', hint: 'Classic and warm' },
  { id: 'mono', label: 'Mono', hint: 'Terminal energy' },
  { id: 'rounded', label: 'Rounded', hint: 'Soft and friendly' },
  { id: 'condensed', label: 'Condensed', hint: 'Tall and tight' },
]

export const CUSTOM_FONT_FAMILY = 'DihSeekCustom'

const FONT_STACKS: Record<string, string> = {
  default: "'Inter', 'Segoe UI Variable Text', 'Segoe UI', system-ui, sans-serif",
  display: "'Bahnschrift', 'Arial Black', 'Segoe UI Variable Display', 'Segoe UI', sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "'Cascadia Code', 'Cascadia Mono', Consolas, 'Courier New', monospace",
  rounded: "'Trebuchet MS', 'Segoe UI Variable Text', 'Segoe UI', sans-serif",
  condensed: "'Arial Narrow', 'Roboto Condensed', 'Segoe UI', sans-serif",
  custom: `'${CUSTOM_FONT_FAMILY}', 'Inter', 'Segoe UI', sans-serif`,
}

export function fontStack(font?: string): string {
  return FONT_STACKS[font ?? 'default'] ?? FONT_STACKS.default
}

export type GameCatalogItem = {
  id: string
  name: string
  short: string
  gradient: string
  accent: string
  emoji: string
  tag: string
  image: string
}

export const GAME_CATALOG: GameCatalogItem[] = [
  {
    id: 'cs2',
    name: 'Counter-Strike 2',
    short: 'CS2',
    gradient: 'linear-gradient(145deg, #ffe600 0%, #e6b800 26%, #171717 58%, #050505 100%)',
    accent: '#ffe600',
    emoji: '🔫',
    tag: 'Tactical FPS',
    image: cs2Art,
  },
  {
    id: 'fortnite',
    name: 'Fortnite',
    short: 'FN',
    gradient: 'linear-gradient(160deg, #7b2ff7 0%, #3a1c71 45%, #0b1230 100%)',
    accent: '#a78bfa',
    emoji: '🛠️',
    tag: 'Battle royale',
    image: fortniteArt,
  },
  {
    id: 'minecraft',
    name: 'Minecraft',
    short: 'MC',
    gradient: 'linear-gradient(160deg, #79c94b 0%, #3f8f3a 40%, #8b5a2b 100%)',
    accent: '#86efac',
    emoji: '⛏️',
    tag: 'Sandbox',
    image: minecraftArt,
  },
  {
    id: 'lol',
    name: 'League of Legends',
    short: 'LOL',
    gradient: 'linear-gradient(160deg, #0a6cff 0%, #062a66 50%, #020913 100%)',
    accent: '#60a5fa',
    emoji: '⚔️',
    tag: 'MOBA',
    image: lolArt,
  },
  {
    id: 'rl',
    name: 'Rocket League',
    short: 'RL',
    gradient: 'linear-gradient(160deg, #ff7a00 0%, #ff2d55 40%, #20104d 100%)',
    accent: '#fb923c',
    emoji: '🚗',
    tag: 'Car football',
    image: rocketLeagueArt,
  },
  {
    id: 'overwatch',
    name: 'Overwatch 2',
    short: 'OW2',
    gradient: 'linear-gradient(160deg, #f5f5f5 0%, #9ca3af 35%, #f97316 100%)',
    accent: '#fdba74',
    emoji: '🛡️',
    tag: 'Hero shooter',
    image: overwatchArt,
  },
  {
    id: 'valorant',
    name: 'VALORANT',
    short: 'VAL',
    gradient: 'linear-gradient(160deg, #ff4655 0%, #7a1420 48%, #0d0d12 100%)',
    accent: '#ff4655',
    emoji: '🎯',
    tag: 'Tactical FPS',
    image: valorantArt,
  },
  {
    id: 'cyberpunk',
    name: 'Cyberpunk 2077',
    short: 'CP77',
    gradient: 'linear-gradient(160deg, #fcee0a 0%, #d4c400 38%, #151515 100%)',
    accent: '#fcee0a',
    emoji: '🌆',
    tag: 'Open world RPG',
    image: cyberpunkArt,
  },
]


export const BANNER_PRESETS: {
  id: string
  label: string
  css: string
}[] = [
  {
    id: 'ember',
    label: 'Ember',
    css: 'radial-gradient(120% 140% at 18% 15%, #ff6b6b 0%, #b3122a 42%, #26060c 100%)',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    css: 'radial-gradient(120% 140% at 80% 10%, #67e8f9 0%, #2563eb 45%, #050b1d 100%)',
  },
  {
    id: 'dusk',
    label: 'Dusk',
    css: 'radial-gradient(120% 140% at 25% 10%, #c084fc 0%, #6d28d9 45%, #0b0618 100%)',
  },
  {
    id: 'forest',
    label: 'Forest',
    css: 'radial-gradient(120% 140% at 70% 0%, #86efac 0%, #15803d 45%, #04120b 100%)',
  },
  {
    id: 'mono',
    label: 'Mono',
    css: 'radial-gradient(120% 140% at 50% 0%, #94a3b8 0%, #334155 45%, #05070c 100%)',
  },
  {
    id: 'candy',
    label: 'Candy',
    css: 'linear-gradient(135deg, #f472b6 0%, #a78bfa 45%, #38bdf8 100%)',
  },
]

export type AvatarFrameCategory =
  | 'Nature & Seasonal'
  | 'Cyber & Futuristic'
  | 'Gaming & Fantasy'
  | 'Creative & Special'

export type AvatarFrameRarity = 'Common' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic'

export type AvatarFrame = {
  id: AvatarFrameId
  label: string
  hint: string
  /** Omitted for the bare "no frame" option. */
  category?: AvatarFrameCategory
  rarity?: AvatarFrameRarity
  /** Gem price. The bare option is always free. */
  price: number
}

/** Compact builder for the hand-drawn creator collection. */
function creatorFrame(
  id: AvatarFrameId,
  label: string,
  hint: string,
  category: AvatarFrameCategory,
  rarity: AvatarFrameRarity,
  price: number,
): AvatarFrame {
  return { id, label, hint, category, rarity, price }
}

export const AVATAR_FRAME_CATEGORIES: AvatarFrameCategory[] = [
  'Nature & Seasonal',
  'Cyber & Futuristic',
  'Gaming & Fantasy',
  'Creative & Special',
]

export const AVATAR_FRAME_RARITIES: AvatarFrameRarity[] = [
  'Common',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic',
]

export const AVATAR_FRAME_RARITY_COLORS: Record<AvatarFrameRarity, string> = {
  Common: '#94a3b8',
  Rare: '#38bdf8',
  Epic: '#a78bfa',
  Legendary: '#fbbf24',
  Mythic: '#fb7185',
}

/**
 * Original frame collection. Each entry has its own artwork in
 * `src/assets/frames` — no shared ring recolors.
 */
export const AVATAR_FRAMES: AvatarFrame[] = [
  { id: 'none', label: 'No frame', hint: 'Your avatar, exactly as it is.', price: 0 },

  /* Nature & Seasonal */
  {
    id: 'aurora-veil',
    label: 'Aurora Veil',
    hint: 'Ribbons of polar light drift around a quiet night sky.',
    category: 'Nature & Seasonal',
    rarity: 'Rare',
    price: 160,
  },
  {
    id: 'solar-phoenix',
    label: 'Solar Phoenix',
    hint: 'Molten feathers fan out from a rising sun.',
    category: 'Nature & Seasonal',
    rarity: 'Legendary',
    price: 420,
  },
  {
    id: 'winter-spark',
    label: 'Winter Spark',
    hint: 'Frosted shards and crystal flakes circle in cold light.',
    category: 'Nature & Seasonal',
    rarity: 'Epic',
    price: 260,
  },
  {
    id: 'sakura-bloom',
    label: 'Sakura Bloom',
    hint: 'Cherry blossoms and soft petals frame a spring evening.',
    category: 'Nature & Seasonal',
    rarity: 'Epic',
    price: 240,
  },
  {
    id: 'storm-dragon',
    label: 'Storm Dragon',
    hint: 'A teal dragon coils through thunder and rain.',
    category: 'Nature & Seasonal',
    rarity: 'Legendary',
    price: 460,
  },
  {
    id: 'snowy-wreath',
    label: 'Snowy Wreath',
    hint: 'Evergreen needles, berries, and warm lights for the season.',
    category: 'Nature & Seasonal',
    rarity: 'Rare',
    price: 140,
  },
  {
    id: 'arctic-wolf',
    label: 'Arctic Wolf',
    hint: 'A frost-white guardian watches from the northern edge.',
    category: 'Nature & Seasonal',
    rarity: 'Epic',
    price: 280,
  },
  {
    id: 'ocean-tide',
    label: 'Ocean Tide',
    hint: 'Layered waves, coral, and sea glass in deep blue.',
    category: 'Nature & Seasonal',
    rarity: 'Rare',
    price: 150,
  },
  {
    id: 'toxic-bloom',
    label: 'Toxic Bloom',
    hint: 'A luminous specimen grows where no one should wander.',
    category: 'Nature & Seasonal',
    rarity: 'Epic',
    price: 220,
  },
  {
    id: 'honey-garden',
    label: 'Honey Garden',
    hint: 'Golden honeycomb, dripping nectar, and busy bees.',
    category: 'Nature & Seasonal',
    rarity: 'Rare',
    price: 120,
  },

  /* Cyber & Futuristic */
  {
    id: 'cyber-pulse',
    label: 'Cyber Pulse',
    hint: 'Neon circuitry pulses in violet and electric cyan.',
    category: 'Cyber & Futuristic',
    rarity: 'Epic',
    price: 240,
  },
  {
    id: 'vaporwave-sunset',
    label: 'Vaporwave Sunset',
    hint: 'A neon horizon, striped sun, and palm silhouettes.',
    category: 'Cyber & Futuristic',
    rarity: 'Epic',
    price: 220,
  },
  {
    id: 'cosmic-orbit',
    label: 'Cosmic Orbit',
    hint: 'Planets trace slow rings through a violet nebula.',
    category: 'Cyber & Futuristic',
    rarity: 'Legendary',
    price: 400,
  },
  {
    id: 'neon-matrix',
    label: 'Neon Matrix',
    hint: 'Magenta data blocks orbit a glitching grid.',
    category: 'Cyber & Futuristic',
    rarity: 'Rare',
    price: 170,
  },
  {
    id: 'soundwave',
    label: 'Soundwave',
    hint: 'Headphones and LED bars wrap around the beat.',
    category: 'Cyber & Futuristic',
    rarity: 'Rare',
    price: 150,
  },
  {
    id: 'crystal-frost',
    label: 'Crystal Frost',
    hint: 'Ice-blue crystals refract a frozen halo.',
    category: 'Cyber & Futuristic',
    rarity: 'Epic',
    price: 260,
  },
  {
    id: 'phantom-flame',
    label: 'Phantom Flame',
    hint: 'Ghostfire curls in violet wisps around the edge.',
    category: 'Cyber & Futuristic',
    rarity: 'Legendary',
    price: 360,
  },

  /* Gaming & Fantasy */
  {
    id: 'royal-crown',
    label: 'Royal Crown',
    hint: 'A jeweled crown and velvet mantle for the throne.',
    category: 'Gaming & Fantasy',
    rarity: 'Mythic',
    price: 600,
  },
  {
    id: 'ronin-blade',
    label: 'Ronin Blade',
    hint: 'A red sun, steel katana, and knotted battle cords.',
    category: 'Gaming & Fantasy',
    rarity: 'Legendary',
    price: 420,
  },
  {
    id: 'magma-rift',
    label: 'Magma Rift',
    hint: 'Basalt plates split over a glowing river of lava.',
    category: 'Gaming & Fantasy',
    rarity: 'Epic',
    price: 280,
  },
  {
    id: 'angel-halo',
    label: 'Angel Halo',
    hint: 'Feathered wings and a golden halo in soft light.',
    category: 'Gaming & Fantasy',
    rarity: 'Legendary',
    price: 400,
  },
  {
    id: 'cloud-nine',
    label: 'Cloud Nine',
    hint: 'A dreamy ring of clouds, sun, and a pastel rainbow.',
    category: 'Gaming & Fantasy',
    rarity: 'Rare',
    price: 140,
  },
  {
    id: 'combat-ready',
    label: 'Combat Ready',
    hint: 'Armored plates, hazard stripes, and a steady reticle.',
    category: 'Gaming & Fantasy',
    rarity: 'Rare',
    price: 120,
  },
  {
    id: 'green-arena',
    label: 'Green Arena',
    hint: 'Competitive brackets and chevrons in arena green.',
    category: 'Gaming & Fantasy',
    rarity: 'Rare',
    price: 130,
  },
  {
    id: 'thunder-lion',
    label: 'Thunder Lion',
    hint: 'A golden lion crowned with crackling storm bolts.',
    category: 'Gaming & Fantasy',
    rarity: 'Legendary',
    price: 440,
  },
  {
    id: 'star-guardian',
    label: 'Star Guardian',
    hint: 'A constellation of four-point stars and a tiny crown.',
    category: 'Gaming & Fantasy',
    rarity: 'Mythic',
    price: 560,
  },
  {
    id: 'frost-skull',
    label: 'Frost Skull',
    hint: 'An icy skull wreathed in blue flame and icicles.',
    category: 'Gaming & Fantasy',
    rarity: 'Epic',
    price: 300,
  },
  {
    id: 'celestial-fox',
    label: 'Celestial Fox',
    hint: 'A nine-tailed fox spirit wreathed in gold and teal.',
    category: 'Gaming & Fantasy',
    rarity: 'Mythic',
    price: 640,
  },

  /* Creative & Special */
  {
    id: 'pixel-love',
    label: 'Pixel Love',
    hint: 'Chunky hearts and arcade blocks in candy pink.',
    category: 'Creative & Special',
    rarity: 'Common',
    price: 80,
  },
  {
    id: 'sakura-blossom',
    label: 'Sakura Branch',
    hint: 'A single blossom branch curves around the frame.',
    category: 'Creative & Special',
    rarity: 'Epic',
    price: 240,
  },
  {
    id: 'crimson-rose',
    label: 'Crimson Rose',
    hint: 'Thorned vines and deep red roses in bloom.',
    category: 'Creative & Special',
    rarity: 'Rare',
    price: 160,
  },
  {
    id: 'steel-chain',
    label: 'Steel Chain',
    hint: 'A heavy chain of brushed steel links and a clasp.',
    category: 'Creative & Special',
    rarity: 'Common',
    price: 90,
  },
  {
    id: 'diamond-elite',
    label: 'Diamond Elite',
    hint: 'Platinum trim and faceted gems in ice blue.',
    category: 'Creative & Special',
    rarity: 'Mythic',
    price: 700,
  },
  {
    id: 'lunar-eclipse',
    label: 'Lunar Eclipse',
    hint: 'Moon phases circle a dark eclipse and silver dust.',
    category: 'Creative & Special',
    rarity: 'Legendary',
    price: 380,
  },
  {
    id: 'butterfly-dream',
    label: 'Butterfly Dream',
    hint: 'Jewel-toned butterflies flutter around soft petals.',
    category: 'Creative & Special',
    rarity: 'Epic',
    price: 260,
  },
  {
    id: 'clockwork',
    label: 'Clockwork',
    hint: 'Brass gears and roman numerals tick around the dial.',
    category: 'Creative & Special',
    rarity: 'Rare',
    price: 150,
  },
  {
    id: 'shadow-cat',
    label: 'Shadow Cat',
    hint: 'A moonlit familiar with violet eyes and a curling tail.',
    category: 'Creative & Special',
    rarity: 'Epic',
    price: 280,
  },

  /* Creator collection — hand-drawn frame sets */
  creatorFrame(
    'crimson-shrine',
    'Crimson Shrine',
    'A torii gate wrapped in cherry blossoms and paper lanterns.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'kitsune-ward',
    'Kitsune Ward',
    'A white fox mask watches over red cords and drifting clouds.',
    'Gaming & Fantasy',
    'Mythic',
    650,
  ),
  creatorFrame(
    'azure-dragon',
    'Azure Dragon',
    'A blue dragon coils through storm clouds and cresting waves.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'moonlit-dream',
    'Moonlit Dream',
    'A crescent moon rests on lavender clouds and golden stars.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'lantern-festival',
    'Lantern Festival',
    'Warm lanterns and blossom branches circle a festival night.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'nocturne-thorns',
    'Nocturne Thorns',
    'Black briars and silver shards catch a violet glow.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'bamboo-grove',
    'Bamboo Grove',
    'Green bamboo, leaves, and a hanging lantern in quiet shade.',
    'Nature & Seasonal',
    'Rare',
    160,
  ),
  creatorFrame(
    'oni-ember',
    'Oni Ember',
    'A red oni mask burns through coils of black smoke.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'frost-fox',
    'Frost Fox',
    'A blue spirit fox curls through snowmelt and purple bloom.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'tidebreaker',
    'Tidebreaker',
    "A ship's wheel, anchor, and salt spray in deep ocean blue.",
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'arcane-orbit',
    'Arcane Orbit',
    'Gold runes and violet gems orbit a floating star.',
    'Gaming & Fantasy',
    'Mythic',
    650,
  ),
  creatorFrame(
    'rose-garden',
    'Rose Garden',
    'Climbing roses and a heart gem frame a soft garden path.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'runestone',
    'Runestone',
    'Mossy stone blocks and blue crystals hum with old magic.',
    'Gaming & Fantasy',
    'Epic',
    260,
  ),
  creatorFrame(
    'ember-phoenix',
    'Ember Phoenix',
    'A phoenix of living flame sweeps around the ring.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'glacier-crown',
    'Glacier Crown',
    'Jagged ice crystals and snowflakes form a frozen crown.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'seraph-wings',
    'Seraph Wings',
    'White wings, a golden halo, and starlight on the rim.',
    'Gaming & Fantasy',
    'Mythic',
    650,
  ),
  creatorFrame(
    'hyperlink',
    'Hyperlink',
    'Cyan and magenta light race around a neon circuit.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'soul-chain',
    'Soul Chain',
    'Heavy chains and silver skulls drift in violet fire.',
    'Creative & Special',
    'Legendary',
    430,
  ),
  creatorFrame(
    'night-wing',
    'Night Wing',
    'Barbed bat wings and dark crystal guard the night.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'wildwood-bloom',
    'Wildwood Bloom',
    'Twisted branches, wildflowers, and butterflies in bloom.',
    'Nature & Seasonal',
    'Rare',
    160,
  ),
  creatorFrame(
    'aegis-laurel',
    'Aegis Laurel',
    'A silver laurel and blue shield stand guard.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'ion-drift',
    'Ion Drift',
    'Ribbons of blue ions slide through the dark.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'orbital-ring',
    'Orbital Ring',
    'Segmented alloy panels lock into a blue-lit orbit.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'iron-snare',
    'Iron Snare',
    'Rusted barbed wire coils into a hard steel ring.',
    'Cyber & Futuristic',
    'Common',
    90,
  ),
  creatorFrame(
    'encrypted-chain',
    'Encrypted Chain',
    'A steel chain and padlock seal the perimeter.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'worldline',
    'Worldline',
    'A wireframe globe traces a slow orbit through space.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'codebreaker',
    'Codebreaker',
    'A visor of blue light crowned with a code sigil.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'sentinel-crest',
    'Sentinel Crest',
    'A laurel wreath and shield built for the front line.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'plasma-veil',
    'Plasma Veil',
    'Violet plasma curls through a ring of dark glass.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'chrome-circuit',
    'Chrome Circuit',
    'Polished chrome segments and electric-blue seams.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'data-stack',
    'Data Stack',
    'A server stack glows beside a seamless metal ring.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'holo-atlas',
    'Holo Atlas',
    'A dotted hologram of the world spins in the dark.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'biometric',
    'Biometric',
    'A fingerprint shield lights the base of a neon ring.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'deep-space',
    'Deep Space',
    'A satellite dish listens at the edge of the void.',
    'Cyber & Futuristic',
    'Legendary',
    430,
  ),
  creatorFrame(
    'modular-core',
    'Modular Core',
    'Floating alloy cubes assemble around a quiet core.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'bassline',
    'Bassline',
    'Equalizer bars rise from a low-lit audio ring.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'target-lock',
    'Target Lock',
    'HUD brackets and a steady reticle hold the line.',
    'Cyber & Futuristic',
    'Common',
    90,
  ),
  creatorFrame(
    'secure-core',
    'Secure Core',
    'A shield lock anchors a ring of brushed steel.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'violet-static',
    'Violet Static',
    'Purple static smoke twists around dark chrome.',
    'Cyber & Futuristic',
    'Rare',
    160,
  ),
  creatorFrame(
    'circuit-bloom',
    'Circuit Bloom',
    'Circuit traces branch out like silver roots.',
    'Cyber & Futuristic',
    'Epic',
    260,
  ),
  creatorFrame(
    'obsidian-bramble',
    'Obsidian Bramble',
    'Black briars and amethyst gems coil in low light.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'cloud-wolf',
    'Cloud Wolf',
    'A blue wolf spirit rides a ribbon of cloud and snow.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'blossom-wreath',
    'Blossom Wreath',
    'Cherry blossoms and soft vines make a spring wreath.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'oni-shade',
    'Oni Shade',
    'A golden oni mask peers from a nest of purple shadow.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'gilded-moon',
    'Gilded Moon',
    'Golden clouds, pearls, and a crescent moon in orbit.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'maple-ronin',
    'Maple Ronin',
    'A katana and red maple leaves circle a wandering blade.',
    'Gaming & Fantasy',
    'Legendary',
    430,
  ),
  creatorFrame(
    'frozen-shrine',
    'Frozen Shrine',
    'A torii gate sits beneath ice, waves, and winter light.',
    'Nature & Seasonal',
    'Legendary',
    430,
  ),
  creatorFrame(
    'nebula-halo',
    'Nebula Halo',
    'Planets and stars drift through a violet nebula ring.',
    'Cyber & Futuristic',
    'Mythic',
    650,
  ),
  creatorFrame(
    'crowned-wings',
    'Crowned Wings',
    'White feathered wings rise beneath a gold crown.',
    'Gaming & Fantasy',
    'Mythic',
    650,
  ),
  creatorFrame(
    'night-rose',
    'Night Rose',
    'Purple roses and thorned vines bloom after dark.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'azure-butterfly',
    'Azure Butterfly',
    'Glowing blue butterflies scatter from a ribbon of light.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'grim-chain',
    'Grim Chain',
    'A black iron chain and skull keep a silent watch.',
    'Creative & Special',
    'Rare',
    160,
  ),
  creatorFrame(
    'golden-dragon',
    'Golden Dragon',
    'A gold dragon curls through pearl-white clouds.',
    'Gaming & Fantasy',
    'Mythic',
    650,
  ),
  creatorFrame(
    'emerald-ivy',
    'Emerald Ivy',
    'Ivy leaves and green crystals climb a natural wreath.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'crimson-butterfly',
    'Crimson Butterfly',
    'Red roses and butterflies tangle in a crimson ring.',
    'Nature & Seasonal',
    'Legendary',
    430,
  ),
  creatorFrame(
    'silver-cloud',
    'Silver Cloud',
    'Silver clouds and a gold crescent drift on the wind.',
    'Creative & Special',
    'Rare',
    160,
  ),
  creatorFrame(
    'amethyst-shards',
    'Amethyst Shards',
    'Faceted amethyst crystals spike from a dark band.',
    'Creative & Special',
    'Epic',
    260,
  ),
  creatorFrame(
    'rosewing',
    'Rosewing',
    'Roses and pale butterflies weave a romantic frame.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
  creatorFrame(
    'celestial-tide',
    'Celestial Tide',
    'A moonlit wave and gold stars curl into a halo.',
    'Creative & Special',
    'Legendary',
    430,
  ),
  creatorFrame(
    'midnight-lotus',
    'Midnight Lotus',
    'Black vines and a glowing lotus close the collection.',
    'Nature & Seasonal',
    'Epic',
    260,
  ),
]

export type ProfileBadge = {
  id: string
  label: string
  short: string
  glyph: string
  color: string
  hint: string
  logo?: string
  image?: string
  premiumOnly?: boolean
}

/**
 * Profile badges are separate from server tags: they describe the person,
 * not the server they belong to.
 */
export const PROFILE_BADGES: ProfileBadge[] = [
  {
    id: 'founder',
    label: 'Founder',
    short: 'FOUNDER',
    glyph: '♛',
    color: '#ff5c6c',
    image: founderBadgeArt,
    hint: 'Built DihSeek from the first line',
  },
  {
    id: 'admin',
    label: 'Admin',
    short: 'ADMIN',
    glyph: '⚔',
    color: '#ff6b9d',
    image: adminBadgeArt,
    hint: 'Keeps the lights on and the tools sharp',
  },
  {
    id: 'mod',
    label: 'Mod',
    short: 'MOD',
    glyph: '🛡',
    color: '#34d399',
    image: modBadgeArt,
    hint: 'Keeps conversations friendly and on track',
  },
  {
    id: 'community',
    label: 'Community',
    short: 'COMMUNITY',
    glyph: '🌐',
    color: '#38bdf8',
    image: communityBadgeArt,
    hint: 'Part of the wider community team',
  },
  {
    id: 'bot',
    label: 'Bot',
    short: 'BOT',
    glyph: '🤖',
    color: '#38bdf8',
    image: botBadgeArt,
    hint: 'Automation and helper energy',
  },
  {
    id: 'premium',
    label: 'DihSeek+',
    short: 'DIHSEEK+',
    glyph: '♛',
    color: '#a855f7',
    image: plusBadgeArt,
    hint: 'DihSeek+ member',
    premiumOnly: true,
  },
  {
    id: 'manager',
    label: 'Manager',
    short: 'MGR',
    glyph: '🛡',
    color: '#fbbf24',
    image: managerBadgeArt,
    hint: 'Keeps the community organised',
  },
  {
    id: 'og',
    label: 'OG Badge',
    short: 'OG',
    glyph: '★',
    color: '#f472b6',
    image: ogBadgeArt,
    hint: 'Here from the very beginning',
  },
  {
    id: 'gameseek',
    label: 'GameSeek+',
    short: 'GAMESEEK+',
    glyph: '＋',
    color: '#a78bfa',
    hint: 'Supports GameSeek and DihSeek',
  },
  {
    id: 'admin-panel',
    label: 'AdminPanel',
    short: 'ADMIN',
    glyph: '⚙',
    color: '#3b82f6',
    image: adminPanelBadgeArt,
    hint: 'Trusted with admin tools',
  },
]

export function profileBadgeById(id: string): ProfileBadge | undefined {
  return PROFILE_BADGES.find((badge) => badge.id === id)
}

/**
 * A custom badge named "DihSeek+" is the membership badge, not a free-form
 * design, so it uses the official illustrated artwork instead of the generic
 * glyph shield. An uploaded logo still wins and keeps the custom shape.
 */
export function customBadgeImage(customBadge: Profile['customBadge']): string | undefined {
  if (!customBadge?.label?.trim() || customBadge.logo) return undefined
  const normalized = customBadge.label.replace(/[\s_-]+/g, '').toLowerCase()
  if (normalized !== 'dihseek+') return undefined
  return profileBadgeById('premium')?.image
}

export function profileBackdropCss(
  backdrop?: ProfileBackdrop,
  preset?: string,
): string {
  if (backdrop?.mode === 'solid') return backdrop.color
  if (backdrop?.mode === 'gradient') {
    return `linear-gradient(135deg, ${backdrop.color} 0%, ${backdrop.color2} 100%)`
  }
  return bannerCss(preset ?? 'ember')
}

export function formatUserId(userId: string): string {
  const clean = userId.replace(/\s+/g, '')
  if (!clean) return '—'
  return clean.replace(/(.{4})/g, '$1 ').trim()
}

export const CHANNEL_CATEGORIES: ChannelCategory[] = [
  {
    id: 'welcome',
    label: 'WELCOME',
    channels: [
      { id: 'rules', label: 'rules', emoji: '📜' },
      { id: 'welcome', label: 'welcome', emoji: '👋' },
      { id: 'website', label: 'website', emoji: '🌐' },
      { id: 'verify', label: 'verify', emoji: '✅' },
    ],
  },
  {
    id: 'info',
    label: 'INFO',
    channels: [
      { id: 'announcements', label: 'announcements', emoji: '📢' },
      { id: 'changelog', label: 'changelog', emoji: '🆕' },
      { id: 'bugfixes', label: 'bugfixes', emoji: '🛠️' },
      { id: 'team', label: 'Team', emoji: '👥' },
      { id: 'upranks', label: 'Upranks / Team', emoji: '🤝' },
    ],
  },
  {
    id: 'activities',
    label: 'ACTIVITIES',
    channels: [
      { id: 'general-chat', label: 'general-chat', emoji: '💬' },
      { id: 'polls', label: 'polls', emoji: '📊' },
      { id: 'status', label: 'status', emoji: '🕹️' },
      { id: 'live-user', label: 'live-user', emoji: '🎧', kind: 'voice' },
      { id: 'dihseek-server', label: 'dihseek-server', emoji: '🖥️' },
    ],
  },
]

export const ALL_CHANNELS = CHANNEL_CATEGORIES.flatMap((c) => c.channels)

export const INITIAL_MESSAGES: Record<string, ChatMessage[]> = {}

export const WALLPAPER_PRESETS: {
  id: WallpaperPreset
  label: string
  hint: string
}[] = [
  { id: 'none', label: 'Pure Black', hint: 'No wallpaper. Minimal and clean.' },
  { id: 'frost', label: 'Frost Forest', hint: 'Winter trees with falling snow.' },
  { id: 'aurora', label: 'Aurora', hint: 'Slow northern lights drift.' },
  { id: 'neon', label: 'Neon Grid', hint: 'Synthwave horizon and grid.' },
  { id: 'space', label: 'Deep Space', hint: 'Stars, nebula and quiet.' },
  { id: 'carbon', label: 'Carbon', hint: 'Subtle dark texture.' },
]

export const STATUS_LABEL: Record<string, string> = {
  online: 'Online',
  idle: 'Away',
  dnd: 'Do not disturb',
  offline: 'Offline',
}

export function bannerCss(preset: string): string {
  return BANNER_PRESETS.find((b) => b.id === preset)?.css ?? BANNER_PRESETS[0].css
}

export function gradientCss(style: NameStyle): string {
  return `linear-gradient(90deg, ${style.from}, ${style.via}, ${style.to}, ${style.from})`
}

export function staticGradientCss(style: NameStyle): string {
  return `linear-gradient(120deg, ${style.from}, ${style.via}, ${style.to})`
}

export function avatarGradient(hue: number): string {
  return `linear-gradient(135deg, hsl(${hue} 72% 58%) 0%, hsl(${(hue + 45) % 360} 68% 36%) 55%, hsl(${(hue + 90) % 360} 55% 20%) 100%)`
}
