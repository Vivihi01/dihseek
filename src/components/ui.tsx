import { forwardRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import type { AvatarFrameId, Member, NameStyle, StatusId } from '../types'
import { avatarGradient, fontStack, gradientCss, staticGradientCss } from '../data'
import { frameAsset, resolveFrameId } from '../frameAssets'
import { isVideoSrc } from '../media'
import { useMediaSrc } from '../mediaStore'
import { Icon, type IconName } from './Icon'

/* ---------------------------------------------------------------- Avatar */

type AvatarProps = {
  name: string
  hue?: number
  src?: string
  size?: number
  status?: StatusId
  showStatus?: boolean
  className?: string
  ring?: boolean
  isSelf?: boolean
  frame?: AvatarFrameId
}

export function Avatar({
  name,
  hue = 220,
  src,
  size = 40,
  status,
  showStatus = false,
  className = '',
  ring = false,
  isSelf = false,
  frame = 'none',
}: AvatarProps) {
  const letter = name.replace(/^#/, '').trim().charAt(0).toUpperCase() || '?'
  const resolvedSrc = useMediaSrc(src)
  const resolvedFrame = resolveFrameId(frame)
  const frameSrc = resolvedFrame === 'none' ? undefined : frameAsset(resolvedFrame)
  const style: CSSProperties = {
    width: size,
    height: size,
    background: src ? '#0b1020' : avatarGradient(hue),
    fontSize: Math.max(12, Math.round(size * 0.4)),
  }

  return (
    <span
      className={`avatar ${ring ? 'avatar-ring' : ''} ${
        frameSrc ? 'avatar-has-frame' : ''
      } ${className}`}
      style={style}
      data-frame={frameSrc ? resolvedFrame : undefined}
    >
      {src && isVideoSrc(src) ? (
        resolvedSrc ? (
          <video
            src={resolvedSrc}
            className="avatar-img"
            autoPlay
            loop
            muted
            playsInline
            draggable={false}
          />
        ) : null
      ) : resolvedSrc ? (
        <img src={resolvedSrc} alt={name} className="avatar-img" draggable={false} />
      ) : isSelf ? (
        <BirdMark size={size} />
      ) : (
        <>
          <span className="avatar-letter">{letter}</span>
          <span className="avatar-shine" />
        </>
      )}
      {frameSrc && (
        <img
          src={frameSrc}
          alt=""
          aria-hidden="true"
          className="avatar-frame-img"
          draggable={false}
          loading="lazy"
          decoding="async"
        />
      )}
      {showStatus && (
        <span
          className={`status-dot status-${status ?? 'offline'}`}
          style={{
            width: Math.min(22, Math.max(9, Math.round(size * 0.22))),
            height: Math.min(22, Math.max(9, Math.round(size * 0.22))),
          }}
        />
      )}
    </span>
  )
}

export function BirdMark({ size = 40 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className="bird-mark"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="birdG" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#c7d7f5" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="32" fill="#0a0d16" />
      <g
        transform="translate(8 8) scale(2)"
        fill="none"
        stroke="#f5f9ff"
        strokeWidth="1.35"
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity="0.96"
      >
        <path d="M16 7h.01" />
        <path d="M3.4 18H12a8 8 0 0 0 8-8V7a4 4 0 0 0-7.28-2.3L2 20" />
        <path d="m20 7 2 .5-2 .5" />
        <path d="M10 18v3" />
        <path d="M14 17.75V21" />
        <path d="M7 18a6 6 0 0 0 3.84-10.61" />
      </g>
    </svg>
  )
}

/* ---------------------------------------------------------------- Status */

export function StatusDot({ status, size = 10 }: { status: StatusId; size?: number }) {
  return <span className={`status-dot status-${status}`} style={{ width: size, height: size }} />
}

/* ----------------------------------------------------------- Name display */

export function NameText({
  name,
  style,
  animate = false,
  className = '',
}: {
  name: string
  style?: NameStyle
  animate?: boolean
  className?: string
}) {
  if (!style) return <span className={className}>{name}</span>
  const font = style.font ?? 'default'
  const effect = style.effect ?? 'slide'
  const speed = style.speed ?? 'normal'
  const classes = `gradient-name name-effect-${effect} name-speed-${speed} ${animate ? 'is-animated' : ''} ${className}`
  return (
    <span
      className={classes}
      data-text={animate ? name : undefined}
      aria-label={animate ? name : undefined}
      style={{
        backgroundImage: animate ? gradientCss(style) : staticGradientCss(style),
        fontFamily: fontStack(font),
      }}
    >
      {name}
    </span>
  )
}

/**
 * The highest role in the current server owns the member's name styling.
 * Personal DihSeek+ styles only apply outside servers, so a role style never
 * leaks into another server, DMs or the friends list.
 */
export function MemberName({
  member,
  className = '',
}: {
  member: Pick<
    Member,
    'name' | 'nameStyle' | 'premium' | 'roleStyle' | 'roleColor' | 'nameScope'
  >
  className?: string
}) {
  if (member.roleStyle) {
    return (
      <NameText
        name={member.name}
        style={member.roleStyle}
        animate={Boolean(member.roleStyle.animate)}
        className={className}
      />
    )
  }
  if (member.nameScope !== 'global') {
    return (
      <span className={className} style={{ color: member.roleColor || '#ffffff' }}>
        {member.name}
      </span>
    )
  }
  const personalStyle = member.premium ? member.nameStyle : undefined
  if (personalStyle) {
    return (
      <NameText
        name={member.name}
        style={personalStyle}
        animate={Boolean(personalStyle.animate && member.premium)}
        className={className}
      />
    )
  }
  return (
    <span className={className} style={{ color: member.roleColor || '#ffffff' }}>
      {member.name}
    </span>
  )
}

export function BannerVideo({ src }: { src?: string }) {
  const resolved = useMediaSrc(src)
  if (!src || !isVideoSrc(src) || !resolved) return null
  return (
    <video
      className="banner-video"
      src={resolved}
      autoPlay
      loop
      muted
      playsInline
      aria-hidden="true"
    />
  )
}

/* ---------------------------------------------------------------- Buttons */

type IconButtonProps = {
  icon: IconName
  label: string
  onClick?: () => void
  active?: boolean
  size?: number
  className?: string
  dot?: boolean
  badge?: ReactNode
}

export function IconButton({
  icon,
  label,
  onClick,
  active,
  size = 18,
  className = '',
  dot,
  badge,
}: IconButtonProps) {
  return (
    <button
      type="button"
      className={`icon-btn ${active ? 'is-active' : ''} ${className}`}
      onClick={onClick}
      title={label}
      aria-label={label}
    >
      <Icon name={icon} size={size} />
      {dot && <span className="icon-btn-dot" />}
      {badge}
    </button>
  )
}

export function PillButton({
  children,
  onClick,
  variant = 'default',
  icon,
  className = '',
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  variant?: 'default' | 'primary' | 'ghost' | 'danger'
  icon?: IconName
  className?: string
  type?: 'button' | 'submit'
}) {
  return (
    <button type={type} className={`pill-btn pill-${variant} ${className}`} onClick={onClick}>
      {icon && <Icon name={icon} size={16} />}
      {children}
    </button>
  )
}

/* ------------------------------------------------------- gradient button */

type GradientButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'default' | 'variant'
  size?: 'sm' | 'md' | 'lg' | 'block'
}

export const GradientButton = forwardRef<HTMLButtonElement, GradientButtonProps>(
  function GradientButton(
    { variant = 'default', size = 'md', className = '', type = 'button', children, ...props },
    ref,
  ) {
    const variantClass = variant === 'variant' ? 'gradient-button-variant' : ''
    const sizeClass = size === 'md' ? '' : `gradient-button-${size}`
    return (
      <button
        ref={ref}
        type={type}
        className={`gradient-button ${variantClass} ${sizeClass} ${className}`.trim()}
        {...props}
      >
        <span className="gradient-button-label">{children}</span>
      </button>
    )
  },
)

/* ---------------------------------------------------------- hover button */

type HoverButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  glowColor?: string
  hoverTextColor?: string
}

export const HoverButton = forwardRef<HTMLButtonElement, HoverButtonProps>(
  function HoverButton(
    {
      className = '',
      glowColor,
      hoverTextColor,
      style,
      type = 'button',
      children,
      onPointerMove,
      ...props
    },
    ref,
  ) {
    const styleWithVars = {
      ...style,
      ...(glowColor ? { '--hover-glow': glowColor } : {}),
      ...(hoverTextColor ? { '--hover-text': hoverTextColor } : {}),
    } as CSSProperties

    return (
      <button
        ref={ref}
        type={type}
        className={`hover-button ${className}`}
        style={styleWithVars}
        onPointerMove={(event) => {
          const rect = event.currentTarget.getBoundingClientRect()
          event.currentTarget.style.setProperty('--hover-x', `${event.clientX - rect.left}px`)
          event.currentTarget.style.setProperty('--hover-y', `${event.clientY - rect.top}px`)
          onPointerMove?.(event)
        }}
        {...props}
      >
        <span className="hover-button-glow" aria-hidden="true" />
        <span className="hover-button-label">{children}</span>
      </button>
    )
  },
)
