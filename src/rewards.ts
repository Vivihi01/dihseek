import type { AvatarFrameId } from './types'

export type RewardsState = {
  gems: number
  advent: number[]
  missionsDate: string
  missions: string[]
  owned: string[]
  /** Permanently unlocked avatar frames. `none` is always available. */
  frames: AvatarFrameId[]
}

export const INITIAL_REWARDS: RewardsState = {
  gems: 1375,
  advent: [],
  missionsDate: '',
  missions: [],
  owned: [],
  frames: ['none'],
}
