import { useMemo } from 'react'

/* deterministic PRNG so flakes never jump between renders */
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

export function Snowfall({
  count = 48,
  className = '',
  seed = 2026,
  minSize = 1.5,
  maxSize = 5,
  minOpacity = 0.18,
  maxOpacity = 0.68,
  bank = false,
}: {
  count?: number
  className?: string
  seed?: number
  minSize?: number
  maxSize?: number
  minOpacity?: number
  maxOpacity?: number
  bank?: boolean
}) {
  const flakes = useMemo(() => {
    const rng = mulberry32(seed)
    return Array.from({ length: count }, () => ({
      left: rng() * 100,
      size: minSize + rng() * (maxSize - minSize),
      delay: -rng() * 18,
      duration: 12 + rng() * 16,
      drift: (rng() - 0.5) * 140,
      opacity: minOpacity + rng() * (maxOpacity - minOpacity),
    }))
  }, [count, seed, minSize, maxSize, minOpacity, maxOpacity])

  return (
    <div className={`snowfall ${className}`.trim()} aria-hidden="true">
      {flakes.map((flake, index) => (
        <span
          key={index}
          className="snowflake"
          style={{
            left: `${flake.left}%`,
            width: flake.size,
            height: flake.size,
            opacity: flake.opacity,
            animationDelay: `${flake.delay}s`,
            animationDuration: `${flake.duration}s`,
            ['--drift' as string]: `${flake.drift}px`,
          }}
        />
      ))}
      {bank && (
        <div className="snow-bank">
          <span className="snow-bank-back" />
          <span className="snow-bank-mid" />
          <span className="snow-bank-front" />
          <span className="snow-bank-sparkles">
            {Array.from({ length: 14 }, (_, index) => (
              <span
                key={index}
                style={{
                  left: `${(index * 17 + 5) % 100}%`,
                  animationDelay: `${-(index * 0.37) % 4}s`,
                  transform: `scale(${0.55 + ((index * 7) % 6) * 0.12})`,
                }}
              />
            ))}
          </span>
        </div>
      )}
    </div>
  )
}
