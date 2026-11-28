import { useEffect, useState } from 'react'
import { del, get, set } from 'idb-keyval'

// Large media (background image, custom sounds) is kept as Blobs under their own
// IndexedDB keys rather than inside the settings, so multi-MB files aren't
// re-serialized on every state change. Settings only hold an id that changes on
// each upload.

export type MediaKey = 'background' | 'sound:spin' | 'sound:win'

const idbKey = (key: MediaKey) => `raffle-drawer:${key}`

export const putMedia = (key: MediaKey, blob: Blob) => set(idbKey(key), blob)
export const loadMedia = (key: MediaKey) => get<Blob>(idbKey(key))
export const deleteMedia = (key: MediaKey) => del(idbKey(key))

// One shared object URL (and one in-flight load) per key, so several components
// using the same media never revoke each other's URL.
const cached = new Map<MediaKey, { id: string; url: string }>()
const pending = new Map<MediaKey, { id: string; promise: Promise<string | null> }>()

export function resolveMediaUrl(key: MediaKey, id: string): Promise<string | null> {
  const c = cached.get(key)
  if (c?.id === id) return Promise.resolve(c.url)
  const p = pending.get(key)
  if (p?.id === id) return p.promise
  const promise = loadMedia(key).then((blob) => {
    if (pending.get(key)?.id === id) pending.delete(key)
    if (!blob) return null
    const current = cached.get(key)
    if (current?.id === id) return current.url
    if (current) URL.revokeObjectURL(current.url)
    const url = URL.createObjectURL(blob)
    cached.set(key, { id, url })
    return url
  })
  pending.set(key, { id, promise })
  return promise
}

/** Object URL for stored media, or null when `id` is null or nothing is stored. */
export function useMediaUrl(key: MediaKey, id: string | null): string | null {
  const initial = cached.get(key)
  const [url, setUrl] = useState<string | null>(initial && initial.id === id ? initial.url : null)
  useEffect(() => {
    if (!id) {
      setUrl(null)
      return
    }
    let alive = true
    void resolveMediaUrl(key, id).then((u) => {
      if (alive) setUrl(u)
    })
    return () => {
      alive = false
    }
  }, [key, id])
  return url
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => resolve(r.result as string)
    r.onerror = () => reject(r.error)
    r.readAsDataURL(blob)
  })
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  return (await fetch(dataUrl)).blob()
}
