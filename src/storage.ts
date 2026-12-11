import { useEffect, useState } from 'react'

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function mergeDefaults<T>(defaults: T, saved: unknown): T {
  if (!isPlainObject(defaults)) return (saved === undefined ? defaults : saved) as T
  if (!isPlainObject(saved)) return defaults
  const next: Record<string, unknown> = { ...defaults }
  for (const [key, value] of Object.entries(saved)) {
    const fallback = (defaults as Record<string, unknown>)[key]
    next[key] = isPlainObject(fallback) && isPlainObject(value) ? mergeDefaults(fallback, value) : value
  }
  return next as T
}

/*
 * Writes are coalesced: a burst of keystrokes or a fast drag only touches
 * localStorage once it settles. A pagehide/visibility flush keeps the last
 * edit safe when the window closes immediately afterwards.
 */
const pending = new Map<string, string>()
let flushTimer: number | null = null

function flushPending() {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer)
    flushTimer = null
  }
  if (pending.size === 0) return
  for (const [key, value] of pending) {
    try {
      localStorage.setItem(key, value)
    } catch {
      /* storage full or unavailable — keep running */
    }
  }
  pending.clear()
}

function scheduleWrite(key: string, value: string) {
  pending.set(key, value)
  if (flushTimer !== null) return
  flushTimer = window.setTimeout(flushPending, 180)
}

if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', flushPending)
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPending()
  })
}

/**
 * Persisted React state. Objects are deep-merged with their defaults so new
 * settings added by a build upgrade appear automatically.
 */
export function usePersistentState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return initial
      return mergeDefaults(initial, JSON.parse(raw))
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      scheduleWrite(key, JSON.stringify(state))
    } catch {
      /* circular data or storage unavailable — keep running */
    }
  }, [key, state])

  return [state, setState] as const
}
