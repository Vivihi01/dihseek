import { AVATAR_FRAMES } from './data'
import type { AvatarFrameId } from './types'

/**
 * Frame artwork is imported as URLs so Vite fingerprints and caches each file.
 * The glob keeps the catalog and the asset folder in sync without 97 imports.
 * The original collection is SVG; the creator collection is transparent WebP.
 */
const frameModules = import.meta.glob('./assets/frames/*.{svg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>

const assetsById = new Map<string, string>()
for (const [path, url] of Object.entries(frameModules)) {
  const name = path
    .slice(path.lastIndexOf('/') + 1)
    .replace(/\.(svg|png|webp)$/i, '')
  assetsById.set(name, url)
}

/** Frames that shipped before the collection update keep working for old saves. */
const LEGACY_FRAME_ALIASES: Record<string, AvatarFrameId> = {
  aurora: 'aurora-veil',
  ember: 'magma-rift',
  gold: 'royal-crown',
  ice: 'crystal-frost',
  neon: 'cyber-pulse',
  holo: 'butterfly-dream',
  galaxy: 'cosmic-orbit',
}

const knownFrameIds = new Set<string>(AVATAR_FRAMES.map((frame) => frame.id))

export function resolveFrameId(value: string | undefined | null): AvatarFrameId {
  if (!value) return 'none'
  const aliased = LEGACY_FRAME_ALIASES[value]
  if (aliased) return aliased
  return knownFrameIds.has(value) ? (value as AvatarFrameId) : 'none'
}

export function frameAsset(id: AvatarFrameId): string | undefined {
  return assetsById.get(id)
}
