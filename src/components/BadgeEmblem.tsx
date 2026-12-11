import type { BadgeVariant } from './badgeArt'

type Palette = {
  light: string
  base: string
  edge: string
}

/**
 * Crisp vector role emblems drawn on a 24×24 grid, scaled into the badge core.
 * They avoid emoji/font dependencies so the marks stay sharp at every size.
 */
export function BadgeEmblem({
  variant,
  palette,
  glyph,
}: {
  variant: BadgeVariant
  palette: Palette
  glyph?: string
}) {
  const line = {
    fill: 'none',
    stroke: palette.light,
    strokeWidth: 2.1,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }
  const solid = {
    fill: palette.light,
    stroke: palette.edge,
    strokeWidth: 0.7,
    strokeLinejoin: 'round' as const,
  }

  if (variant === 'custom') {
    return (
      <text
        x="48"
        y="61"
        textAnchor="middle"
        fill={palette.light}
        stroke={palette.edge}
        strokeWidth="0.8"
        fontSize="42"
        fontWeight="800"
        fontFamily="Segoe UI, Inter, sans-serif"
      >
        {glyph || '✦'}
      </text>
    )
  }

  return (
    <g transform="translate(28.8 26.4) scale(1.6)">
      {variant === 'founder' && (
        <g>
          <path
            {...solid}
            d="M4 17.5h16l-1.2-11-4.5 3.4L12 4.2l-2.3 5.7-4.5-3.4Z"
          />
          <path {...line} d="M6.8 20.4h10.4" />
          <circle cx="12" cy="10.4" r="1.2" fill={palette.base} stroke={palette.edge} strokeWidth="0.45" />
          <circle cx="11.6" cy="10" r="0.36" fill="#ffffff" stroke="none" opacity="0.9" />
        </g>
      )}

      {variant === 'admin' && (
        <g {...line}>
          <path d="M4.2 19.8 19.8 4.2" />
          <path d="M3.4 14.6 9.4 20.6" />
          <path d="M19.8 19.8 4.2 4.2" />
          <path d="M20.6 14.6 14.6 20.6" />
          <circle cx="4.2" cy="19.8" r="1.15" fill={palette.light} stroke="none" />
          <circle cx="19.8" cy="19.8" r="1.15" fill={palette.light} stroke="none" />
        </g>
      )}

      {variant === 'mod' && (
        <g>
          <path
            {...line}
            d="M12 3.2 20 6.1v5.4c0 4.7-3.2 8.2-8 10-4.8-1.8-8-5.3-8-10V6.1Z"
          />
          <path {...line} d="m8.3 11.5 2.6 2.6 4.8-5.1" />
        </g>
      )}

      {variant === 'community' && (
        <g {...line}>
          <circle cx="12" cy="12" r="8.5" />
          <ellipse cx="12" cy="12" rx="3.7" ry="8.5" />
          <path d="M3.7 9h16.6M3.7 15h16.6" />
        </g>
      )}

      {variant === 'bot' && (
        <g>
          <g {...line}>
            <rect x="5" y="7.4" width="14" height="11.6" rx="3.2" />
            <path d="M12 7.4V4.6" />
            <path d="M3 11.4v4.2M21 11.4v4.2" />
            <path d="M9.5 16.2h5" />
          </g>
          <circle cx="12" cy="3.4" r="1.25" fill={palette.light} />
          <circle cx="9.2" cy="12.4" r="1.15" fill={palette.light} />
          <circle cx="14.8" cy="12.4" r="1.15" fill={palette.light} />
        </g>
      )}

      {variant === 'premium' && (
        <g>
          <path
            {...solid}
            d="M3.6 17.8h16.8l-1.3-11.4-4.7 3.6L12 3.6l-2.4 6.4-4.7-3.6Z"
          />
          <path {...line} d="M6.6 20.6h10.8" />
          <circle cx="12" cy="12.6" r="1.4" fill={palette.base} stroke={palette.edge} strokeWidth="0.45" />
          <circle cx="11.55" cy="12.15" r="0.4" fill="#ffffff" stroke="none" opacity="0.9" />
          <circle cx="6.1" cy="7.9" r="0.95" fill={palette.light} stroke="none" />
          <circle cx="17.9" cy="7.9" r="0.95" fill={palette.light} stroke="none" />
        </g>
      )}

      {variant === 'manager' && (
        <g>
          <path
            {...line}
            d="M12 3.2 20 6.1v5.4c0 4.7-3.2 8.2-8 10-4.8-1.8-8-5.3-8-10V6.1Z"
          />
          <path
            {...solid}
            d="m12 7.1 1.36 2.76 3.04.44-2.2 2.15.52 3.03L12 14.05l-2.72 1.43.52-3.03-2.2-2.15 3.04-.44Z"
          />
        </g>
      )}

      {variant === 'og' && (
        <g>
          <path
            {...solid}
            d="m12 2.6 2.78 5.96 6.5.63-4.9 4.36 1.43 6.4L12 16.82l-5.81 3.13 1.43-6.4-4.9-4.36 6.5-.63Z"
          />
          <circle cx="20.2" cy="5.2" r="1.1" fill={palette.light} />
          <circle cx="4" cy="18.8" r="0.9" fill={palette.light} />
        </g>
      )}

      {variant === 'gameseek' && (
        <g>
          <path
            {...line}
            d="M7.2 7.8h9.6c2.2 0 4 1.6 4.4 3.8l.8 4.4c.3 1.7-1.7 2.8-2.9 1.6L16.6 15H7.4l-2.5 2.6c-1.2 1.2-3.2.1-2.9-1.6l.8-4.4C3.2 9.4 5 7.8 7.2 7.8Z"
          />
          <path {...line} d="M7.7 10.3v3.4M6 12h3.4" />
          <circle cx="16" cy="11.2" r="1.05" fill={palette.light} />
          <circle cx="17.9" cy="13.5" r="1.05" fill={palette.light} />
        </g>
      )}

      {variant === 'admin-panel' && (
        <g>
          <g {...line}>
            <path d="M3.8 7h16.4M3.8 12h16.4M3.8 17h16.4" />
          </g>
          <circle cx="8.3" cy="7" r="2" fill={palette.base} stroke={palette.light} strokeWidth="1.5" />
          <circle cx="15" cy="12" r="2" fill={palette.base} stroke={palette.light} strokeWidth="1.5" />
          <circle cx="10.2" cy="17" r="2" fill={palette.base} stroke={palette.light} strokeWidth="1.5" />
        </g>
      )}
    </g>
  )
}

/** Subtle role-specific engraving that sits behind the emblem. */
export function BadgeOrnament({
  variant,
  palette,
}: {
  variant: BadgeVariant
  palette: Palette
}) {
  const lineProps = {
    fill: 'none',
    stroke: palette.light,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  }

  if (variant === 'founder') {
    return (
      <g opacity="0.48" {...lineProps} strokeWidth="1.15">
        <path d="M33 72c4 4 9 6 15 6s11-2 15-6" />
        <path d="M30 67c-1 4 0 7 2 10M66 67c1 4 0 7-2 10" opacity="0.6" />
        <circle cx="26" cy="50" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="70" cy="50" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="48" cy="23" r="1" fill={palette.light} stroke="none" opacity="0.7" />
      </g>
    )
  }

  if (variant === 'admin') {
    return (
      <g opacity="0.4" {...lineProps} strokeWidth="1.2">
        <path d="M22 32 33 25M74 32 63 25M19 42h8M69 42h8" opacity="0.55" />
        <circle cx="18" cy="62" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="78" cy="62" r="1.4" fill={palette.light} stroke="none" />
        <path d="M28 82h8M60 82h8" opacity="0.35" />
      </g>
    )
  }

  if (variant === 'mod') {
    return (
      <g opacity="0.42" {...lineProps} strokeWidth="1.3">
        <path d="M21 38l6 6-6 6M75 38l-6 6 6 6" />
        <circle cx="48" cy="78" r="2" fill={palette.light} stroke="none" opacity="0.5" />
        <path d="M36 22h24" opacity="0.4" />
      </g>
    )
  }

  if (variant === 'community') {
    return (
      <g opacity="0.46" {...lineProps}>
        <ellipse
          cx="48"
          cy="45"
          rx="34"
          ry="12"
          transform="rotate(-18 48 45)"
          strokeWidth="1.1"
          strokeDasharray="2 5"
        />
        <circle cx="78" cy="34" r="1.8" fill={palette.light} stroke="none" />
        <circle cx="18" cy="58" r="1.4" fill={palette.light} stroke="none" />
      </g>
    )
  }

  if (variant === 'bot') {
    return (
      <g opacity="0.38" {...lineProps} strokeWidth="1.1">
        <path d="M29 44H20V32h5M67 44h9V32h-5M29 58H21v9M67 58h8v9" />
        <circle cx="25" cy="32" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="71" cy="32" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="21" cy="67" r="1.4" fill={palette.light} stroke="none" />
        <circle cx="75" cy="67" r="1.4" fill={palette.light} stroke="none" />
      </g>
    )
  }

  if (variant === 'premium') {
    return (
      <g opacity="0.46" {...lineProps} strokeWidth="1.1">
        <path d="M48 24v56M34 38l14-14 14 14" opacity="0.4" />
        <path
          d="M48 15l1.5 3.3 3.3 1.5-3.3 1.5-1.5 3.3-1.5-3.3-3.3-1.5 3.3-1.5Z"
          fill={palette.light}
          stroke="none"
          opacity="0.8"
        />
        <circle cx="24" cy="34" r="1.5" fill={palette.light} stroke="none" />
        <circle cx="72" cy="34" r="1.5" fill={palette.light} stroke="none" />
        <circle cx="48" cy="70" r="1.2" fill={palette.light} stroke="none" />
      </g>
    )
  }

  if (variant === 'manager') {
    return (
      <g opacity="0.42" {...lineProps} strokeWidth="1.15">
        <path d="M22 70c5-13 15-21 26-23M74 70c-5-13-15-21-26-23" />
        <path d="M25 61l-3 5M31 55l-2 6M38 50l-1 6M71 61l3 5M65 55l2 6M58 50l1 6" opacity="0.7" />
      </g>
    )
  }

  if (variant === 'og') {
    return (
      <g opacity="0.38" {...lineProps} strokeWidth="1.1">
        <circle cx="48" cy="54" r="28" strokeDasharray="2 6" opacity="0.55" />
        <path
          d="M48 16v6M48 86v6M16 54h6M74 54h6M26 32l4 4M70 72l4 4M70 32l-4 4M26 72l4 4"
          opacity="0.65"
        />
      </g>
    )
  }

  if (variant === 'gameseek') {
    return (
      <g opacity="0.52" {...lineProps} strokeWidth="1.2">
        <path d="M17 45h5M17 53h5M74 45h5M74 53h5" />
        <path
          d="M48 15.5l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z"
          fill={palette.light}
          stroke="none"
          opacity="0.85"
        />
        <circle cx="22" cy="49" r="1.35" fill={palette.light} stroke="none" />
        <circle cx="74" cy="49" r="1.35" fill={palette.light} stroke="none" />
      </g>
    )
  }

  if (variant === 'admin-panel') {
    return (
      <g opacity="0.42" {...lineProps}>
        <circle cx="48" cy="54" r="27" strokeWidth="1" strokeDasharray="3 5" />
        <circle cx="48" cy="24" r="1.7" fill={palette.light} stroke="none" />
        <circle cx="72" cy="66" r="1.7" fill={palette.light} stroke="none" />
        <circle cx="24" cy="66" r="1.7" fill={palette.light} stroke="none" />
      </g>
    )
  }

  return (
    <g opacity="0.42" {...lineProps} strokeWidth="1.3">
      <path d="M27 27v7M23.5 30.5h7M70 69v7M66.5 72.5h7" />
      <circle cx="68" cy="26" r="1.4" fill={palette.light} stroke="none" />
      <circle cx="26" cy="74" r="1.2" fill={palette.light} stroke="none" />
    </g>
  )
}
