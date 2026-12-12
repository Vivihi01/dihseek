import { putMedia } from './mediaStore'

/* ------------------------------------------------------------------ media */

export type MediaKind = 'avatar' | 'banner' | 'wallpaper' | 'chat'

type Limit = {
  static: number
  animated: number
  video: number
  max: number
  quality: number
}

const LIMITS: Record<MediaKind, Limit> = {
  avatar: { static: 10 * 1024 * 1024, animated: 2.5 * 1024 * 1024, video: 1.5 * 1024 * 1024, max: 512, quality: 0.9 },
  banner: { static: 15 * 1024 * 1024, animated: 5 * 1024 * 1024, video: 5 * 1024 * 1024, max: 1600, quality: 0.86 },
  wallpaper: { static: 18 * 1024 * 1024, animated: 8 * 1024 * 1024, video: 8 * 1024 * 1024, max: 2200, quality: 0.88 },
  chat: { static: 15 * 1024 * 1024, animated: 8 * 1024 * 1024, video: 8 * 1024 * 1024, max: 1600, quality: 0.88 },
}

const ANIMATED_TYPES = new Set(['image/gif', 'image/apng', 'image/webp'])
const VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/ogg'])

export function isVideoSrc(src?: string): boolean {
  if (!src) return false
  return (
    src.startsWith('data:video/') ||
    src.startsWith('idb:video:') ||
    /\.(mp4|webm|mov|m4v|ogv)(\?|#|$)/i.test(src)
  )
}

export function isAnimatedSrc(src?: string): boolean {
  if (!src) return false
  return (
    src.startsWith('data:image/gif') ||
    src.startsWith('data:image/apng') ||
    src.startsWith('data:image/webp') ||
    isVideoSrc(src)
  )
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

export const SOUND_MAX_BYTES = 5 * 1024 * 1024
export const SOUND_MAX_SECONDS = 20
export const EMOJI_MAX_BYTES = 512 * 1024
export const EMOJI_MAX_SIZE = 128

function readAudioDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const audio = new Audio()
    let settled = false
    const finish = (value: number) => {
      if (settled) return
      settled = true
      URL.revokeObjectURL(url)
      resolve(value)
    }
    const timer = window.setTimeout(() => finish(0), 4000)
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer)
      finish(Number.isFinite(audio.duration) ? audio.duration : 0)
    }
    audio.onerror = () => {
      window.clearTimeout(timer)
      finish(0)
    }
    audio.preload = 'metadata'
    audio.src = url
    audio.load()
  })
}

/** Validate and store a soundboard clip. Returns the stored ref and duration. */
export async function prepareSound(file: File): Promise<{ ref: string; duration: number }> {
  if (!file.type.startsWith('audio/')) {
    throw new Error('Choose an audio file for the soundboard.')
  }
  if (file.size > SOUND_MAX_BYTES) {
    throw new Error('That sound is too large — keep it under 5 MB.')
  }
  const duration = await readAudioDuration(file)
  if (duration > SOUND_MAX_SECONDS + 0.25) {
    throw new Error(`That sound is ${duration.toFixed(1)}s — keep clips under 20 seconds.`)
  }
  return { ref: await putMedia(file, 'audio'), duration }
}

function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Could not decode that image.'))
    image.src = dataUrl
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not compress that image.'))),
      'image/webp',
      quality,
    )
  })
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`
}

/**
 * Prepare an uploaded file and store the bytes in IndexedDB. Static images are
 * resized and compressed; GIF/APNG/WebP animations and short videos are kept
 * intact so they keep moving. Returns a small `idb:image:…` / `idb:video:…` key
 * that is safe to persist in localStorage.
 */
export async function prepareMedia(file: File, kind: MediaKind): Promise<string> {
  const limit = LIMITS[kind]

  if (VIDEO_TYPES.has(file.type) || file.type.startsWith('video/')) {
    if (file.size > limit.video) {
      throw new Error(`That video is too large — keep it under ${formatMb(limit.video)}.`)
    }
    return putMedia(file, 'video')
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('Choose an image, GIF, WebP, APNG or short video file.')
  }

  if (ANIMATED_TYPES.has(file.type)) {
    if (file.size > limit.animated) {
      throw new Error(`That animation is too large — keep it under ${formatMb(limit.animated)}.`)
    }
    return putMedia(file, 'image')
  }

  if (file.size > limit.static) {
    throw new Error(`That image is too large — keep it under ${formatMb(limit.static)}.`)
  }

  const original = await readFileAsDataUrl(file)
  const image = await loadImage(original)
  const scale = Math.min(1, limit.max / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return putMedia(file, 'image')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, width, height)

  try {
    const compressed = await canvasToBlob(canvas, limit.quality)
    return await putMedia(compressed, 'image')
  } catch {
    return putMedia(file, 'image')
  }
}

/**
 * Server emojis are tiny reaction images. Animations are kept as-is so GIFs
 * stay animated, while static images are squared down to 128px to save space.
 */
export async function prepareEmoji(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a PNG, GIF, WebP or APNG image for the emoji.')
  }
  if (file.size > EMOJI_MAX_BYTES) {
    throw new Error(`That emoji is too large — keep it under ${formatMb(EMOJI_MAX_BYTES)}.`)
  }
  if (ANIMATED_TYPES.has(file.type)) return putMedia(file, 'image')

  const original = await readFileAsDataUrl(file)
  const image = await loadImage(original)
  const scale = Math.min(1, EMOJI_MAX_SIZE / Math.max(image.width, image.height))
  const width = Math.max(1, Math.round(image.width * scale))
  const height = Math.max(1, Math.round(image.height * scale))

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return putMedia(file, 'image')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 0, 0, width, height)

  try {
    const compressed = await canvasToBlob(canvas, 0.92)
    return await putMedia(compressed, 'image')
  } catch {
    return putMedia(file, 'image')
  }
}

export function mediaHint(kind: MediaKind): string {
  const limit = LIMITS[kind]
  return `Images up to ${formatMb(limit.static)} · GIF/APNG/WebP up to ${formatMb(
    limit.animated,
  )} · video up to ${formatMb(limit.video)}`
}
