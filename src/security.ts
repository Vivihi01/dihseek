/* --------------------------------------------------------------- security */

/**
 * Local-only password hashing. DihSeek runs entirely on this device, so this
 * keeps the stored value from being human-readable without pretending to be a
 * server-grade password database.
 */
export function hashPassword(password: string): string {
  const salted = `dihseek:${password}`
  let hash = 0x811c9dc5
  for (let i = 0; i < salted.length; i++) {
    hash ^= salted.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

export function generateSecurityCode(): string {
  const values = new Uint32Array(1)
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(values)
  } else {
    values[0] = Math.floor(Math.random() * 0xffffffff)
  }
  return String(100000 + (values[0] % 900000))
}

export function keybindFromEvent(event: KeyboardEvent): string | null {
  const key = event.key
  if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Dead'].includes(key)) return null
  const parts: string[] = []
  if (event.ctrlKey) parts.push('Ctrl')
  if (event.shiftKey) parts.push('Shift')
  if (event.altKey) parts.push('Alt')
  if (event.metaKey) parts.push('Meta')
  let label = key
  if (key === ' ') label = 'Space'
  else if (key === 'Escape') label = 'Esc'
  else if (key === 'ArrowUp') label = 'Up'
  else if (key === 'ArrowDown') label = 'Down'
  else if (key === 'ArrowLeft') label = 'Left'
  else if (key === 'ArrowRight') label = 'Right'
  else if (key.length === 1) label = key.toUpperCase()
  else label = key[0].toUpperCase() + key.slice(1)
  parts.push(label)
  return parts.join('+')
}

export function formatBinding(binding: string): string[] {
  return binding.split('+').filter(Boolean)
}
