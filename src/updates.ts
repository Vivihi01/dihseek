import { APP_VERSION } from './data'

export type UpdateRelease = {
  version: string
  title: string
  date: string
  notes: string[]
  downloadUrl: string
  preview?: boolean
}

export const RELEASES_URL = 'https://github.com/Vivihi01/dihseek/releases'

/**
 * Installed clients cannot read a private source repository. Release binaries
 * are published to a public companion repository so the updater can fetch them
 * without a GitHub token.
 */
export const PUBLIC_RELEASES_REPO = 'Vivihi01/dihseek-releases'
export const PUBLIC_RELEASES_URL = `https://github.com/${PUBLIC_RELEASES_REPO}/releases`
export const PUBLIC_RELEASES_API = `https://api.github.com/repos/${PUBLIC_RELEASES_REPO}/releases/latest`

export type DesktopUpdateState = {
  state:
    | 'idle'
    | 'checking'
    | 'update-available'
    | 'update-not-available'
    | 'downloading'
    | 'update-downloaded'
    | 'error'
    | 'disabled'
  version?: string
  percent?: number
  message?: string
  releaseName?: string
  releaseNotes?: string[]
  releaseUrl?: string
  portable?: boolean
}

/** Community invite shown in the update dialog. Set this when the server is live. */
export const DISCORD_INVITE_URL = ''

export const UPDATE_MANIFEST_URL_KEY = 'dihseek.updates.manifestUrl.v1'
export const UPDATE_DISMISSED_KEY = 'dihseek.updates.dismissed.v1'

function versionParts(value: string): number[] {
  return value
    .trim()
    .replace(/^v/i, '')
    .split('-')[0]
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0)
}

export function compareVersions(a: string, b: string): number {
  const left = versionParts(a)
  const right = versionParts(b)
  const length = Math.max(left.length, right.length)
  for (let index = 0; index < length; index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0)
    if (difference !== 0) return difference > 0 ? 1 : -1
  }
  return 0
}

function nextPreviewVersion(version: string): string {
  const parts = versionParts(version)
  while (parts.length < 3) parts.push(0)
  parts[2] += 1
  return parts.slice(0, 3).join('.')
}

export function updatePreviewRequested(): boolean {
  try {
    const value = new URLSearchParams(window.location.search).get('updatePreview')
    return value === '1' || value === 'true'
  } catch {
    return false
  }
}

export function resolveUpdateManifestUrl(): string {
  try {
    const saved = localStorage.getItem(UPDATE_MANIFEST_URL_KEY)?.trim()
    if (saved && /^https?:\/\//i.test(saved)) return saved
  } catch {
    /* storage unavailable */
  }
  const configured = import.meta.env.VITE_UPDATE_MANIFEST_URL
  if (typeof configured === 'string' && configured.trim()) return configured.trim()
  return new URL('updates.json', document.baseURI).toString()
}

function normalizeRelease(value: unknown): UpdateRelease | null {
  if (!value || typeof value !== 'object') return null
  const record = value as Record<string, unknown>
  const version = typeof record.version === 'string' ? record.version.trim() : ''
  if (!/^\d+(\.\d+){0,2}$/.test(version)) return null
  const notes = Array.isArray(record.notes)
    ? record.notes
        .filter((note): note is string => typeof note === 'string')
        .map((note) => note.trim())
        .filter(Boolean)
        .slice(0, 12)
    : []
  const title = typeof record.title === 'string' ? record.title.trim() : ''
  const date = typeof record.date === 'string' ? record.date.trim() : ''
  const downloadUrl =
    typeof record.downloadUrl === 'string' && /^https?:\/\//i.test(record.downloadUrl)
      ? record.downloadUrl
      : ''
  return { version, title, date, notes, downloadUrl }
}

/*
 * The update manifest lives beside the app by default. Point
 * VITE_UPDATE_MANIFEST_URL (or the localStorage key above) at a hosted JSON file
 * to announce future versions without rebuilding the installed app.
 */
function notesFromBody(body: unknown): string[] {
  if (typeof body !== 'string') return []
  return body
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*#\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 10)
}

/**
 * Reads the newest public release from GitHub. This is the web fallback and
 * also keeps the notice useful when the desktop updater is unavailable.
 */
export async function fetchLatestGitHubRelease(): Promise<UpdateRelease | null> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 8000)
  try {
    const response = await fetch(PUBLIC_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!response.ok) return null
    const payload = (await response.json()) as {
      tag_name?: unknown
      name?: unknown
      body?: unknown
      published_at?: unknown
      html_url?: unknown
      assets?: Array<{ name?: unknown; browser_download_url?: unknown }>
    }
    const version =
      typeof payload.tag_name === 'string'
        ? payload.tag_name.trim().replace(/^v/i, '')
        : ''
    if (!/^\d+(\.\d+){0,2}$/.test(version)) return null
    const setup = Array.isArray(payload.assets)
      ? payload.assets.find(
          (asset) =>
            typeof asset.browser_download_url === 'string' &&
            /setup.*\.exe$/i.test(String(asset.name ?? '')),
        )
      : undefined
    const published =
      typeof payload.published_at === 'string' ? new Date(payload.published_at) : null
    const release: UpdateRelease = {
      version,
      title: typeof payload.name === 'string' ? payload.name : 'DihSeek update',
      date:
        published && !Number.isNaN(published.getTime())
          ? published.toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })
          : '',
      notes: notesFromBody(payload.body),
      downloadUrl:
        (typeof setup?.browser_download_url === 'string'
          ? setup.browser_download_url
          : '') ||
        (typeof payload.html_url === 'string' ? payload.html_url : PUBLIC_RELEASES_URL),
    }
    if (updatePreviewRequested()) {
      const base =
        compareVersions(release.version, APP_VERSION) > 0 ? release.version : APP_VERSION
      return { ...release, version: nextPreviewVersion(base), preview: true }
    }
    return release
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}

export async function fetchUpdateRelease(): Promise<UpdateRelease | null> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch(resolveUpdateManifestUrl(), {
      cache: 'no-store',
      signal: controller.signal,
    })
    if (!response.ok) return null
    const payload: unknown = await response.json()
    const raw =
      payload && typeof payload === 'object' && 'latest' in payload
        ? (payload as { latest: unknown }).latest
        : payload
    const release = normalizeRelease(raw)
    if (!release) return null
    if (updatePreviewRequested()) {
      const base =
        compareVersions(release.version, APP_VERSION) > 0 ? release.version : APP_VERSION
      return { ...release, version: nextPreviewVersion(base), preview: true }
    }
    return release
  } catch {
    return null
  } finally {
    window.clearTimeout(timer)
  }
}
