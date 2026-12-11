import { useCallback, useEffect, useRef, useState } from 'react'

/** Matches the exit animation duration in the stylesheet. */
export const MOTION_CLOSE_MS = 180

export function shouldReduceMotion(): boolean {
  if (typeof window === 'undefined') return false
  return (
    document.body.classList.contains('reduce-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

/** Delay used before unmounting an element that is playing its exit animation. */
export function closeDelay(duration = MOTION_CLOSE_MS): number {
  return shouldReduceMotion() ? 0 : duration
}

/**
 * Keeps an overlay mounted long enough to play its exit animation before the
 * parent unmounts it. Every visual close path should call `requestClose`.
 */
export function useMotionClose(
  onClose: () => void,
  duration = MOTION_CLOSE_MS,
): {
  closing: boolean
  requestClose: () => void
} {
  const [closing, setClosing] = useState(false)
  const timerRef = useRef<number | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current)
        timerRef.current = null
      }
    }
  }, [])

  const requestClose = useCallback(() => {
    if (timerRef.current !== null) return
    setClosing(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      onCloseRef.current()
    }, closeDelay(duration))
  }, [duration])

  return { closing, requestClose }
}

/**
 * Boolean panel flag that stays mounted while it animates out. Components
 * render while `open` is true and add their closing class while `closing`.
 */
export function useAnimatedFlag(
  initial = false,
  duration = MOTION_CLOSE_MS,
): {
  open: boolean
  closing: boolean
  show: () => void
  hide: () => void
  reset: () => void
  toggle: () => void
} {
  const [open, setOpen] = useState(initial)
  const [closing, setClosing] = useState(false)
  const timerRef = useRef<number | null>(null)
  const openRef = useRef(initial)

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
  }, [])

  useEffect(() => clearTimer, [clearTimer])

  const show = useCallback(() => {
    clearTimer()
    openRef.current = true
    setClosing(false)
    setOpen(true)
  }, [clearTimer])

  const hide = useCallback(() => {
    if (timerRef.current !== null) return
    if (!openRef.current) return
    setClosing(true)
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null
      openRef.current = false
      setOpen(false)
      setClosing(false)
    }, closeDelay(duration))
  }, [duration])

  const reset = useCallback(() => {
    clearTimer()
    openRef.current = false
    setOpen(false)
    setClosing(false)
  }, [clearTimer])

  const toggle = useCallback(() => {
    if (timerRef.current !== null || !openRef.current) show()
    else hide()
  }, [hide, show])

  return { open, closing, show, hide, reset, toggle }
}
