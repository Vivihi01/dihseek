/**
 * Geometry and palette helpers for the illustrated badge collection.
 * The badge silhouettes are deliberately different per role so the set reads
 * as a designed achievement series rather than repeated recolored hexagons.
 */

export type BadgeVariant =
  | 'founder'
  | 'admin'
  | 'mod'
  | 'community'
  | 'bot'
  | 'premium'
  | 'manager'
  | 'og'
  | 'gameseek'
  | 'admin-panel'
  | 'custom'

export const BADGE_VARIANT_BY_ID: Record<string, BadgeVariant> = {
  founder: 'founder',
  admin: 'admin',
  mod: 'mod',
  community: 'community',
  bot: 'bot',
  premium: 'premium',
  manager: 'manager',
  og: 'og',
  gameseek: 'gameseek',
  'admin-panel': 'admin-panel',
}

function starPoints(
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points: number,
  rotation = -90,
) {
  const coords: string[] = []
  const step = (Math.PI * 2) / points
  for (let i = 0; i < points; i += 1) {
    const outerAngle = ((rotation + i * (360 / points)) * Math.PI) / 180
    const innerAngle = outerAngle + step / 2
    coords.push(
      `${(cx + Math.cos(outerAngle) * outer).toFixed(2)} ${(cy + Math.sin(outerAngle) * outer).toFixed(2)}`,
    )
    coords.push(
      `${(cx + Math.cos(innerAngle) * inner).toFixed(2)} ${(cy + Math.sin(innerAngle) * inner).toFixed(2)}`,
    )
  }
  return `M${coords.join('L')}Z`
}

function gearPoints(cx: number, cy: number, outer: number, root: number, teeth: number) {
  const coords: string[] = []
  const step = (Math.PI * 2) / teeth
  for (let i = 0; i < teeth; i += 1) {
    const base = i * step
    const angles = [base - step * 0.5, base - step * 0.22, base + step * 0.22, base + step * 0.5]
    const radii = [root, outer, outer, root]
    angles.forEach((angle, index) => {
      const radius = radii[index]
      const x = cx + Math.cos(angle) * radius
      const y = cy + Math.sin(angle) * radius
      coords.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
    })
  }
  return `M${coords.join('L')}Z`
}

export const BADGE_SHAPES: Record<BadgeVariant, string> = {
  // Crowned crest: three points cut into the top edge.
  founder:
    'M14 25 22 12 32 22 48 8 64 22 74 12 82 25V62C82 82 66 96 48 103 30 96 14 82 14 62Z',
  // Angular command shield.
  admin: 'M48 4 84 25 76 82 48 104 20 82 12 25Z',
  // Soft teardrop shield.
  mod: 'M48 7C61 13 73 16 82 18V52C82 76 67 93 48 102 29 93 14 76 14 52V18C23 16 35 13 48 7Z',
  // Round community world.
  community: 'M48 4A45 45 0 1 1 47.9 94A45 45 0 1 1 48 4Z',
  // Automation hex.
  bot: 'M48 6 82 25V77L48 103 14 77V25Z',
  // Premium diamond.
  premium: 'M48 4 88 44 48 103 8 44Z',
  // Manager medallion with ribbon tails behind it.
  manager: 'M48 8A40 40 0 1 1 47.9 88A40 40 0 1 1 48 8Z',
  // Retro eight-point burst.
  og: starPoints(48, 54, 46, 35, 8),
  // GameSeek plus silhouette.
  gameseek:
    'M38 7H58Q64 7 64 13V31H82Q88 31 88 37V62Q88 68 82 68H64V90Q64 100 54 100H42Q32 100 32 90V68H14Q8 68 8 62V37Q8 31 14 31H32V13Q32 7 38 7Z',
  // Admin tools cog.
  'admin-panel': gearPoints(48, 54, 46, 35, 10),
  // Member-made signature plate.
  custom: 'M22 8H74Q86 8 86 20V72Q86 92 66 99H30Q10 92 10 72V20Q10 8 22 8Z',
}

export const MANAGER_RIBBONS =
  'M31 78 20 103 37 97 45 87ZM65 78 76 103 59 97 51 87Z'

export const PREMIUM_WING =
  'M31 40C21 33 12 33 4 40 11 41 15 45 18 50 11 50 7 54 5 60 13 58 20 60 26 67 22 56 24 47 31 40Z'

/** The exact brand red squircle from the DihSeek logo. */
export const BRAND_RED = '#f43f5e'

export function normalizeColor(input?: string, fallback = '#5ecfff') {
  if (!input) return fallback
  const value = input.trim()
  if (/^#[0-9a-f]{6}$/i.test(value)) return value
  if (/^#[0-9a-f]{3}$/i.test(value)) {
    return `#${value[1]}${value[1]}${value[2]}${value[2]}${value[3]}${value[3]}`
  }
  return fallback
}

function channels(hex: string) {
  const color = normalizeColor(hex)
  return {
    r: parseInt(color.slice(1, 3), 16),
    g: parseInt(color.slice(3, 5), 16),
    b: parseInt(color.slice(5, 7), 16),
  }
}

export function mixColor(color: string, target: string, amount: number) {
  const a = channels(color)
  const b = channels(target)
  const mix = (x: number, y: number) => Math.round(x + (y - x) * amount)
  return `#${[mix(a.r, b.r), mix(a.g, b.g), mix(a.b, b.b)]
    .map((value) => value.toString(16).padStart(2, '0'))
    .join('')}`
}

export function withAlpha(color: string, alpha: number) {
  const { r, g, b } = channels(color)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}
