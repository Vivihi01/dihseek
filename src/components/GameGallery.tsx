import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react'
import { GAME_CATALOG } from '../data'
import { Icon } from './Icon'

/**
 * Cover-flow game picker for the Teammates tab.
 *
 * The pointer's horizontal position picks the nearest card, the cards glide to
 * their new depth with a small RAF loop, and the loop stops as soon as the deck
 * is at rest so an idle tab costs nothing.
 */
export function GameGallery({
  activeIndex,
  onSelect,
  reduceMotion = false,
}: {
  activeIndex: number
  onSelect: (index: number) => void
  reduceMotion?: boolean
}) {
  const stage = useRef<HTMLDivElement>(null)
  const cards = useRef<Array<HTMLButtonElement | null>>([])
  const position = useRef(activeIndex)
  const target = useRef(activeIndex)
  const frame = useRef(0)
  const [systemReduce, setSystemReduce] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const still = reduceMotion || systemReduce

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setSystemReduce(query.matches)
    query.addEventListener?.('change', onChange)
    return () => query.removeEventListener?.('change', onChange)
  }, [])

  const paint = useCallback(() => {
    const stageEl = stage.current
    const stageWidth = stageEl?.clientWidth ?? 800
    const spacing = Math.max(96, Math.min(172, stageWidth * 0.22))
    cards.current.forEach((card, index) => {
      if (!card) return
      const distance = index - position.current
      const depth = Math.min(Math.abs(distance), 3)
      const rotation = Math.max(-1, Math.min(1, -distance)) * Math.min(depth, 1.4) * 34
      card.style.transform = [
        `translate3d(${(distance * spacing).toFixed(2)}px, 0, ${(-depth * 92).toFixed(2)}px)`,
        `rotateY(${rotation.toFixed(2)}deg)`,
        `scale(${(1 - depth * 0.04).toFixed(3)})`,
      ].join(' ')
      card.style.opacity = String(1 - Math.min(depth / 4.2, 0.74))
      card.style.zIndex = String(100 - Math.round(depth * 10))
      card.style.pointerEvents = depth > 2.4 ? 'none' : ''
    })
  }, [])

  const animate = useCallback(() => {
    const delta = target.current - position.current
    if (Math.abs(delta) < 0.002) {
      position.current = target.current
      paint()
      frame.current = 0
      return
    }
    position.current += delta * 0.13
    paint()
    frame.current = window.requestAnimationFrame(animate)
  }, [paint])

  useLayoutEffect(() => {
    paint()
  }, [paint])

  useEffect(() => {
    target.current = activeIndex
    if (still) {
      if (frame.current) {
        window.cancelAnimationFrame(frame.current)
        frame.current = 0
      }
      position.current = activeIndex
      paint()
      return
    }
    if (frame.current) window.cancelAnimationFrame(frame.current)
    frame.current = window.requestAnimationFrame(animate)
  }, [activeIndex, animate, paint, still])

  useEffect(() => {
    const stageEl = stage.current
    if (!stageEl || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => paint())
    observer.observe(stageEl)
    return () => observer.disconnect()
  }, [paint])

  useEffect(
    () => () => {
      if (frame.current) window.cancelAnimationFrame(frame.current)
      frame.current = 0
    },
    [],
  )

  const count = GAME_CATALOG.length
  const activeRef = useRef(activeIndex)

  useEffect(() => {
    activeRef.current = activeIndex
  }, [activeIndex])

  const go = (delta: number, moveFocus = false) => {
    const next = Math.max(0, Math.min(count - 1, activeRef.current + delta))
    if (next === activeRef.current) return
    activeRef.current = next
    onSelect(next)
    if (moveFocus) {
      window.requestAnimationFrame(() => cards.current[next]?.focus())
    }
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === 'touch') return
    const source = event.target
    const hovered = source instanceof Element ? source.closest('.game-card') : null
    if (hovered && hovered === cards.current[activeRef.current]) return
    const rect = event.currentTarget.getBoundingClientRect()
    if (!rect.width) return
    const ratio = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width))
    const next = Math.round(ratio * (count - 1))
    if (next !== activeRef.current) {
      activeRef.current = next
      onSelect(next)
    }
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault()
      go(1, true)
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault()
      go(-1, true)
    } else if (event.key === 'Home') {
      event.preventDefault()
      go(-count, true)
    } else if (event.key === 'End') {
      event.preventDefault()
      go(count, true)
    }
  }

  return (
    <section
      className="game-gallery"
      role="region"
      aria-roledescription="carousel"
      aria-label="Game gallery"
      onKeyDown={onKeyDown}
    >
      <div
        className="game-gallery-stage"
        ref={stage}
        onPointerMove={onPointerMove}
      >
        {GAME_CATALOG.map((item, index) => (
          <button
            type="button"
            key={item.id}
            ref={(element) => {
              cards.current[index] = element
            }}
            className={`game-card ${index === activeIndex ? 'is-selected' : ''}`}
            aria-label={`${item.name}, ${item.tag}`}
            aria-current={index === activeIndex}
            tabIndex={index === activeIndex ? 0 : -1}
            onPointerDown={() => onSelect(index)}
            onClick={() => onSelect(index)}
            style={{ '--game-accent': item.accent } as CSSProperties}
          >
            <span className="game-art" style={{ background: item.gradient }}>
              <img
                className="game-art-img"
                src={item.image}
                alt=""
                loading="lazy"
                draggable={false}
              />
              <span className="game-short">{item.short}</span>
              <span className="game-tag">{item.tag}</span>
            </span>
            <span className="game-name">{item.name}</span>
          </button>
        ))}
      </div>

      <div className="game-gallery-controls">
        <button
          type="button"
          className="game-gallery-arrow"
          aria-label="Previous game"
          disabled={activeIndex === 0}
          onClick={() => go(-1)}
        >
          <Icon name="chevronLeft" size={16} />
        </button>
        <span className="game-gallery-count" aria-live="polite">
          {activeIndex + 1} / {count}
        </span>
        <button
          type="button"
          className="game-gallery-arrow"
          aria-label="Next game"
          disabled={activeIndex === count - 1}
          onClick={() => go(1)}
        >
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </section>
  )
}
