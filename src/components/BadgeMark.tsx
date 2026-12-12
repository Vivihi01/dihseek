import type { CSSProperties } from 'react'
import { useId } from 'react'
import { useMediaSrc } from '../mediaStore'
import { BadgeEmblem, BadgeOrnament } from './BadgeEmblem'
import {
  BADGE_SHAPES,
  BADGE_VARIANT_BY_ID,
  BRAND_RED,
  MANAGER_RIBBONS,
  PREMIUM_WING,
  mixColor,
  normalizeColor,
  withAlpha,
} from './badgeArt'
import { DIHSEEK_MONOGRAM_PATH } from './Logo'

export type BadgeMarkData = {
  id?: string
  color: string
  glyph?: string
  logo?: string
  image?: string
}

/**
 * An illustrated achievement medallion. Each badge has its own silhouette and
 * role ornament, a brushed-metal rim, an enamel core, and the original DihSeek
 * "D" seal at the base.
 */
export function BadgeMark({
  badge,
  size = 'md',
  className = '',
}: {
  badge: BadgeMarkData
  size?: 'sm' | 'md' | 'lg'
  className?: string
}) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const logoSrc = useMediaSrc(badge.logo)
  const accent = normalizeColor(badge.color)
  const variant = (badge.id && BADGE_VARIANT_BY_ID[badge.id]) || 'custom'
  const shape = BADGE_SHAPES[variant]
  const light = mixColor(accent, '#ffffff', 0.68)
  const edge = mixColor(accent, '#05070d', 0.45)
  const palette = { light, base: accent, edge }

  const id = (part: string) => `bm-${part}-${uid}`
  const coreTransform = 'translate(48 54) scale(0.84) translate(-48 -54)'
  const bandTransform = 'translate(48 54) scale(0.93) translate(-48 -54)'
  const edgeTransform = 'translate(48 54) scale(0.885) translate(-48 -54)'
  const emblemTransform = 'translate(48 49) scale(1.32) translate(-48 -46)'

  const style = {
    '--badge-color': accent,
  } as CSSProperties

  if (badge.image) {
    return (
      <span
        className={`badge-mark badge-mark-${size} has-image ${className}`.trim()}
        style={style}
      >
        <img src={badge.image} alt="" draggable={false} />
      </span>
    )
  }

  return (
    <span
      className={`badge-mark badge-mark-${size} badge-mark-${variant} ${className}`.trim()}
      style={style}
    >
      <svg viewBox="0 0 96 108" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={id('metal')} x1="12" y1="6" x2="84" y2="105" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#f8fafc" />
            <stop offset="0.18" stopColor="#cbd5e1" />
            <stop offset="0.38" stopColor="#64748b" />
            <stop offset="0.55" stopColor="#e2e8f0" />
            <stop offset="0.76" stopColor="#94a3b8" />
            <stop offset="1" stopColor="#475569" />
          </linearGradient>
          <linearGradient id={id('accent')} x1="18" y1="10" x2="78" y2="102" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={mixColor(accent, '#ffffff', 0.3)} />
            <stop offset="0.45" stopColor={accent} />
            <stop offset="1" stopColor={mixColor(accent, '#05070d', 0.3)} />
          </linearGradient>
          <linearGradient id={id('enamel')} x1="48" y1="10" x2="48" y2="104" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor={mixColor(accent, '#10162b', 0.78)} />
            <stop offset="0.52" stopColor="#0a0e1c" />
            <stop offset="1" stopColor="#05070d" />
          </linearGradient>
          <radialGradient id={id('glow')} cx="0.5" cy="0.32" r="0.62">
            <stop offset="0" stopColor={accent} stopOpacity="0.42" />
            <stop offset="0.55" stopColor={accent} stopOpacity="0.14" />
            <stop offset="1" stopColor={accent} stopOpacity="0" />
          </radialGradient>
          <linearGradient id={id('gloss')} x1="20" y1="8" x2="62" y2="70" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.24" />
            <stop offset="0.45" stopColor="#ffffff" stopOpacity="0.05" />
            <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id={id('shade')} x1="48" y1="52" x2="48" y2="108" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#000000" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.5" />
          </linearGradient>
          <linearGradient id={id('seal')} x1="39" y1="81" x2="57" y2="99" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#ff8c97" />
            <stop offset="0.52" stopColor={BRAND_RED} />
            <stop offset="1" stopColor="#9c0d22" />
          </linearGradient>
          <clipPath id={id('core')}>
            <path d={shape} transform={coreTransform} />
          </clipPath>
          <clipPath id={id('logo')}>
            <circle cx="48" cy="47" r="24" />
          </clipPath>
        </defs>

        {variant === 'premium' && (
          <g>
            <g>
              <path
                d={PREMIUM_WING}
                fill={withAlpha(accent, 0.64)}
                stroke={withAlpha(light, 0.7)}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="M28 45C20 41 14 42 9 46M25 54C19 51 14 52 10 56M29 38C23 35 17 34 12 35"
                fill="none"
                stroke={withAlpha(light, 0.5)}
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
            <g transform="translate(96 0) scale(-1 1)">
              <path
                d={PREMIUM_WING}
                fill={withAlpha(accent, 0.64)}
                stroke={withAlpha(light, 0.7)}
                strokeWidth="1.1"
                strokeLinejoin="round"
              />
              <path
                d="M28 45C20 41 14 42 9 46M25 54C19 51 14 52 10 56M29 38C23 35 17 34 12 35"
                fill="none"
                stroke={withAlpha(light, 0.5)}
                strokeWidth="1"
                strokeLinecap="round"
              />
            </g>
          </g>
        )}

        {variant === 'manager' && (
          <path
            d={MANAGER_RIBBONS}
            fill={`url(#${id('accent')})`}
            stroke={withAlpha(light, 0.5)}
            strokeWidth="0.9"
          />
        )}

        <path d={shape} fill={withAlpha(accent, 0.16)} transform="translate(0 2.5)" />

        <path
          d={shape}
          fill={`url(#${id('metal')})`}
          stroke={withAlpha('#ffffff', 0.34)}
          strokeWidth="1"
        />
        <path d={shape} fill={`url(#${id('accent')})`} transform={bandTransform} />
        <path d={shape} fill="#0b0f1c" transform={edgeTransform} />
        <path d={shape} fill={`url(#${id('enamel')})`} transform={coreTransform} />

        <g clipPath={`url(#${id('core')})`}>
          <rect x="0" y="0" width="96" height="108" fill={`url(#${id('glow')})`} />
          {!logoSrc && (
            <g transform="translate(25 25) scale(0.72)" opacity="0.075">
              <path d={DIHSEEK_MONOGRAM_PATH} fill="#ffffff" fillRule="evenodd" />
            </g>
          )}
          {logoSrc ? (
            <g>
              <circle
                cx="48"
                cy="47"
                r="25"
                fill="#05070d"
                stroke={withAlpha(light, 0.45)}
                strokeWidth="1.1"
              />
              <image
                href={logoSrc}
                x="24"
                y="23"
                width="48"
                height="48"
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#${id('logo')})`}
              />
            </g>
          ) : (
            <g className="badge-mark-emblem" transform={emblemTransform}>
              <BadgeEmblem variant={variant} palette={palette} glyph={badge.glyph} />
            </g>
          )}
          <path d="M-10 82 82 -8h20L10 94Z" fill={`url(#${id('gloss')})`} />
          <rect x="0" y="50" width="96" height="58" fill={`url(#${id('shade')})`} />
          {!logoSrc && <BadgeOrnament variant={variant} palette={palette} />}
        </g>

        <path
          d={shape}
          fill="none"
          stroke={withAlpha('#ffffff', 0.22)}
          strokeWidth="1"
          transform="translate(48 54) scale(0.855) translate(-48 -54)"
        />

        <g>
          <rect
            x="38.1"
            y="82.2"
            width="19.8"
            height="19.8"
            rx="5"
            fill="#000000"
            opacity="0.42"
          />
          <rect
            x="38.1"
            y="81"
            width="19.8"
            height="19.8"
            rx="5"
            fill={`url(#${id('metal')})`}
            stroke={withAlpha('#ffffff', 0.34)}
            strokeWidth="0.8"
          />
          <rect
            x="39.75"
            y="82.65"
            width="16.5"
            height="16.5"
            rx="3.6"
            fill={`url(#${id('seal')})`}
            stroke={withAlpha('#40030c', 0.55)}
            strokeWidth="0.7"
          />
          <g transform="translate(39.75 82.65) scale(0.2578125)">
            <path
              d={DIHSEEK_MONOGRAM_PATH}
              fill="#ffffff"
              fillRule="evenodd"
              opacity="0.98"
            />
          </g>
        </g>
      </svg>
    </span>
  )
}
