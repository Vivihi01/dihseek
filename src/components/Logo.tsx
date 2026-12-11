import brandMark from '../assets/dihseek-app-icon.png'

/** The original DihSeek "D" monogram, shared by the badge seals. */
export const DIHSEEK_MONOGRAM_PATH =
  'M20 14h11.3C43.4 14 52 21.7 52 32s-8.6 18-20.7 18H20Zm7.4 7.4v21.2h4C39.9 42.6 45 38 45 32s-5.1-10.6-13.6-10.6Z'

/*
 * DihSeek brand mark — the app icon artwork: a crimson squircle with the
 * slanted "D", a red halo, snow sparkles and a snow-capped drift.
 */
export function LogoMark({
  size = 28,
  className = '',
}: {
  size?: number
  className?: string
}) {
  return (
    <img
      src={brandMark}
      className={`ds-logo ${className}`}
      style={{ width: size, height: size, display: 'block' }}
      width={size}
      height={size}
      alt=""
      role="img"
      aria-label="DihSeek"
      draggable={false}
    />
  )
}
