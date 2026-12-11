import { useEffect, useState } from 'react'

/**
 * Uploaded avatars, banners and wallpapers live in IndexedDB instead of
 * localStorage. That keeps profile JSON small and lets animated GIF/WebP or a
 * short video survive a reload without blowing the 5 MB localStorage quota.
 */

const DB_NAME = 'dihseek-media'
const STORE = 'files'
const DB_VERSION = 1

let dbPromise: Promise<IDBDatabase> | null = null
const urlCache = new Map<string, string>()
const requestCache = new Map<string, Promise<string | null>>()

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable.'))
      return
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Could not open media storage.'))
  })
  return dbPromise
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error ?? new Error('Media storage failed.'))
    tx.onabort = () => reject(tx.error ?? new Error('Media storage was aborted.'))
  })
}

export async function putMedia(blob: Blob, kind: 'image' | 'video' | 'audio'): Promise<string> {
  const db = await openDb()
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  const tx = db.transaction(STORE, 'readwrite')
  tx.objectStore(STORE).put(blob, id)
  await txDone(tx)
  return `idb:${kind}:${id}`
}

function mediaId(ref: string): string {
  return ref.split(':').slice(2).join(':')
}

export async function getMediaUrl(ref: string): Promise<string | null> {
  const cached = urlCache.get(ref)
  if (cached) return cached
  const pending = requestCache.get(ref)
  if (pending) return pending

  const request = (async () => {
    try {
      const db = await openDb()
      const tx = db.transaction(STORE, 'readonly')
      const result = await new Promise<Blob | undefined>((resolve, reject) => {
        const get = tx.objectStore(STORE).get(mediaId(ref))
        get.onsuccess = () => resolve(get.result as Blob | undefined)
        get.onerror = () => reject(get.error)
      })
      if (!result) return null
      const url = URL.createObjectURL(result)
      urlCache.set(ref, url)
      return url
    } catch {
      return null
    } finally {
      requestCache.delete(ref)
    }
  })()

  requestCache.set(ref, request)
  return request
}

export function isStoredMedia(src?: string): boolean {
  return Boolean(src?.startsWith('idb:'))
}

export function useMediaSrc(src?: string): string | undefined {
  const [resolved, setResolved] = useState<string | undefined>(
    src && !isStoredMedia(src) ? src : undefined,
  )

  useEffect(() => {
    let cancelled = false
    if (!src) {
      setResolved(undefined)
      return
    }
    if (!isStoredMedia(src)) {
      setResolved(src)
      return
    }
    setResolved(urlCache.get(src))
    void getMediaUrl(src).then((url) => {
      if (!cancelled && url) setResolved(url)
    })
    return () => {
      cancelled = true
    }
  }, [src])

  return resolved
}

export async function clearMediaStore(): Promise<void> {
  for (const url of urlCache.values()) URL.revokeObjectURL(url)
  urlCache.clear()
  requestCache.clear()
  try {
    const db = await openDb()
    const tx = db.transaction(STORE, 'readwrite')
    tx.objectStore(STORE).clear()
    await txDone(tx)
  } catch {
    /* storage unavailable */
  }
}
