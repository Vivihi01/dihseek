/// <reference types="vite/client" />

import type { DesktopUpdateState } from './updates'

declare global {
  interface Window {
    dihseekDesktop?: {
      isDesktop: true
      updates: {
        check: () => Promise<void>
        download: () => Promise<void>
        install: () => Promise<void>
        onStatus: (listener: (state: DesktopUpdateState) => void) => () => void
      }
    }
  }
}

export {}
