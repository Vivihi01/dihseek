import type { Profile } from './types'

/** Every local account starts with this balance the first time it is seen. */
export const STARTING_GEMS = 1375

/** DihSeek+ members can send at most this many gems per local day. */
export const DAILY_GEM_TRANSFER_LIMIT = 1000

export type GemTransferRecord = {
  /** Local calendar day that `amount` belongs to. */
  date: string
  amount: number
}

export type GemsState = {
  /** Per-account wallets keyed by lowercase username. */
  balances: Record<string, number>
  /** Trailing daily transfer usage, used to enforce the DihSeek+ cap. */
  transfers: Record<string, GemTransferRecord>
}

export const INITIAL_GEMS: GemsState = {
  balances: {},
  transfers: {},
}

export function gemDayKey(date = new Date()): string {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`
}

export function gemAccountKey(profile: Pick<Profile, 'username'>): string {
  return profile.username.trim().toLowerCase()
}

export function gemBalance(state: GemsState, username: string): number {
  return state.balances[username.trim().toLowerCase()] ?? STARTING_GEMS
}

export function gemsSentToday(state: GemsState, username: string): number {
  const record = state.transfers[username.trim().toLowerCase()]
  return record && record.date === gemDayKey() ? record.amount : 0
}

export function normalizeGemAmount(value: number): number {
  if (!Number.isFinite(value)) return 0
  return Math.max(0, Math.min(Number.MAX_SAFE_INTEGER, Math.floor(value)))
}
