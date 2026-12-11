import type { CSSProperties } from 'react'
import { useMediaSrc } from '../mediaStore'
import type { Server } from '../types'
import { LogoMark } from './Logo'

export function ServerIcon({
  server,
  size = 40,
  className = '',
  style,
}: {
  server: Server
  size?: number
  className?: string
  style?: CSSProperties
}) {
  const icon = useMediaSrc(server.icon)

  if (server.builtin && !icon) {
    return (
      <span className={`server-icon ${className}`} style={{ width: size, height: size, ...style }}>
        <LogoMark size={size} />
      </span>
    )
  }

  return (
    <span
      className={`server-icon ${className}`}
      style={{
        width: size,
        height: size,
        background: icon
          ? '#0a0f1a'
          : `linear-gradient(145deg, ${server.accent}, color-mix(in srgb, ${server.accent} 35%, #000000))`,
        fontSize: Math.max(11, Math.round(size * 0.42)),
        ...style,
      }}
      aria-hidden="true"
    >
      {icon ? (
        <img src={icon} alt="" className="server-icon-img" draggable={false} />
      ) : (
        <span className="server-icon-glyph">{server.glyph || server.name.charAt(0)}</span>
      )}
    </span>
  )
}
