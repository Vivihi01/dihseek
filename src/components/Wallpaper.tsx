import { useMemo } from 'react'
import type { AppSettings, WallpaperPreset } from '../types'
import { isVideoSrc } from '../media'
import { useMediaSrc } from '../mediaStore'
import { Snowfall } from './Snowfall'

/* deterministic PRNG so scenery never jumps between renders */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeTree(
  rng: () => number,
  x: number,
  baseY: number,
  height: number,
  depth: number,
): string[] {
  const paths: string[] = []
  const grow = (x1: number, y1: number, angle: number, len: number, d: number) => {
    const x2 = x1 + Math.cos(angle) * len
    const y2 = y1 + Math.sin(angle) * len
    paths.push(`M${x1.toFixed(1)} ${y1.toFixed(1)}L${x2.toFixed(1)} ${y2.toFixed(1)}`)
    if (d <= 0) return
    const branches = rng() > 0.42 ? 2 : 3
    for (let i = 0; i < branches; i++) {
      const spread = 0.26 + rng() * 0.42
      const dir = i === 0 ? -spread : i === 1 ? spread : (rng() - 0.5) * 0.4
      grow(x2, y2, angle + dir, len * (0.66 + rng() * 0.1), d - 1)
    }
  }
  grow(x, baseY, -Math.PI / 2 + (rng() - 0.5) * 0.08, height * 0.34, depth)
  return paths
}

function TreeLayer({
  seed,
  count,
  baseY,
  minH,
  maxH,
  color,
  width,
  opacity,
  depth,
}: {
  seed: number
  count: number
  baseY: number
  minH: number
  maxH: number
  color: string
  width: number
  opacity: number
  depth: number
}) {
  const paths = useMemo(() => {
    const rng = mulberry32(seed)
    const all: string[] = []
    for (let i = 0; i < count; i++) {
      const x = (1600 / count) * (i + 0.5) + (rng() - 0.5) * 90
      const h = minH + rng() * (maxH - minH)
      all.push(...makeTree(rng, x, baseY, h, depth))
    }
    return all
  }, [seed, count, baseY, minH, maxH, depth])

  return (
    <g opacity={opacity} stroke={color} strokeWidth={width} fill="none" strokeLinecap="round">
      {paths.map((d, i) => (
        <path key={i} d={d} />
      ))}
    </g>
  )
}

function FrostScene({ mini = false }: { mini?: boolean }) {
  return (
    <svg
      className="art art-frost-svg"
      viewBox="0 0 1600 900"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="skyGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#aeb9c9" />
          <stop offset="0.45" stopColor="#818d9f" />
          <stop offset="0.78" stopColor="#4b5565" />
          <stop offset="1" stopColor="#242b37" />
        </linearGradient>
        <radialGradient id="moonGlow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#f4f8ff" stopOpacity="0.95" />
          <stop offset="0.4" stopColor="#e7eefc" stopOpacity="0.35" />
          <stop offset="1" stopColor="#e7eefc" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="groundGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d7dfea" stopOpacity="0.55" />
          <stop offset="0.5" stopColor="#98a4b4" stopOpacity="0.35" />
          <stop offset="1" stopColor="#1d2330" stopOpacity="0.9" />
        </linearGradient>
        <linearGradient id="fogGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e2e9f3" stopOpacity="0" />
          <stop offset="1" stopColor="#e2e9f3" stopOpacity="0.35" />
        </linearGradient>
      </defs>

      <rect width="1600" height="900" fill="url(#skyGrad)" />
      <circle cx="1180" cy="150" r="210" fill="url(#moonGlow)" />
      <circle cx="1180" cy="150" r="46" fill="#f2f6ff" opacity="0.75" />

      <TreeLayer
        seed={17}
        count={18}
        baseY={812}
        minH={190}
        maxH={320}
        color="#59637a"
        width={1.6}
        opacity={0.5}
        depth={5}
      />
      <TreeLayer
        seed={41}
        count={12}
        baseY={836}
        minH={330}
        maxH={480}
        color="#333c4d"
        width={2.4}
        opacity={0.8}
        depth={6}
      />
      {!mini && (
        <TreeLayer
          seed={73}
          count={6}
          baseY={900}
          minH={500}
          maxH={760}
          color="#141922"
          width={4.2}
          opacity={0.92}
          depth={7}
        />
      )}

      <ellipse cx="800" cy="720" rx="900" ry="220" fill="url(#fogGrad)" />
      <rect y="770" width="1600" height="130" fill="url(#groundGrad)" />
      <ellipse cx="800" cy="880" rx="1000" ry="120" fill="#131822" opacity="0.75" />
    </svg>
  )
}

function AuroraScene() {
  const stars = useMemo(() => {
    const rng = mulberry32(91)
    return Array.from({ length: 90 }, () => ({
      x: rng() * 100,
      y: rng() * 70,
      s: 0.5 + rng() * 1.8,
      o: 0.25 + rng() * 0.7,
      d: rng() * 6,
    }))
  }, [])

  return (
    <div className="art art-aurora" aria-hidden="true">
      {stars.map((star, i) => (
        <span
          key={i}
          className="star-dot"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.s,
            height: star.s,
            opacity: star.o,
            animationDelay: `${star.d}s`,
          }}
        />
      ))}
      <span className="aurora-band aurora-band-1" />
      <span className="aurora-band aurora-band-2" />
      <span className="aurora-band aurora-band-3" />
      <span className="aurora-ridge aurora-ridge-1" />
      <span className="aurora-ridge aurora-ridge-2" />
    </div>
  )
}

function NeonScene() {
  return (
    <div className="art art-neon" aria-hidden="true">
      <span className="neon-sun" />
      <span className="neon-haze" />
      <span className="neon-grid" />
      <span className="neon-scan" />
    </div>
  )
}

function SpaceScene() {
  const stars = useMemo(() => {
    const rng = mulberry32(404)
    return Array.from({ length: 140 }, () => ({
      x: rng() * 100,
      y: rng() * 100,
      s: 0.6 + rng() * 2,
      o: 0.2 + rng() * 0.8,
      d: rng() * 7,
    }))
  }, [])

  return (
    <div className="art art-space" aria-hidden="true">
      <span className="nebula nebula-1" />
      <span className="nebula nebula-2" />
      <span className="nebula nebula-3" />
      {stars.map((star, i) => (
        <span
          key={i}
          className="star-dot"
          style={{
            left: `${star.x}%`,
            top: `${star.y}%`,
            width: star.s,
            height: star.s,
            opacity: star.o,
            animationDelay: `${star.d}s`,
          }}
        />
      ))}
    </div>
  )
}

function CarbonScene() {
  return <div className="art art-carbon" aria-hidden="true" />
}

export function WallpaperArt({ preset }: { preset: WallpaperPreset }) {
  switch (preset) {
    case 'frost':
      return <FrostScene />
    case 'aurora':
      return <AuroraScene />
    case 'neon':
      return <NeonScene />
    case 'space':
      return <SpaceScene />
    case 'carbon':
      return <CarbonScene />
    default:
      return <div className="art art-none" aria-hidden="true" />
  }
}

export function Wallpaper({
  settings,
  reduceMotion,
}: {
  settings: AppSettings['wallpaper']
  reduceMotion: boolean
}) {
  const isCustom = settings.preset === 'custom' && settings.customUrl
  const customSrc = useMediaSrc(isCustom ? settings.customUrl : undefined)
  return (
    <div className={`wallpaper ${reduceMotion ? 'no-motion' : ''}`} aria-hidden="true">
      {isCustom ? (
        isVideoSrc(settings.customUrl) ? (
          <video
            className="wallpaper-img"
            src={customSrc}
            autoPlay
            loop
            muted
            playsInline
            style={{
              filter: settings.blur ? `blur(${settings.blur}px)` : undefined,
              transform: `scale(${settings.scale / 100})`,
            }}
          />
        ) : (
          <img
            className="wallpaper-img"
            src={customSrc}
            alt=""
            style={{
              filter: settings.blur ? `blur(${settings.blur}px)` : undefined,
              transform: `scale(${settings.scale / 100})`,
            }}
            draggable={false}
          />
        )
      ) : (
        <WallpaperArt preset={settings.preset} />
      )}
      <div className="wallpaper-dim" style={{ opacity: settings.dim / 100 }} />
      <div className="wallpaper-vignette" />
      {settings.snow && (settings.preset === 'frost' || settings.preset === 'space') && (
        <Snowfall />
      )}
    </div>
  )
}
