export interface StoredAudioClip {
  id: string
  name: string
  blob: Blob
  mimeType: string
  duration: number
  peaks: number[]
  sizeBytes: number
  color: string
  songId: string | null
  createdAt: string
  offlineCached: boolean
}

const DB_NAME = 'setlistmaster-audio-db'
const DB_VERSION = 1
const CLIPS_STORE = 'clips'
const RECOVERY_STORE = 'recovery'
const RECOVERY_KEY = 'active-recording-backup'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB nu este disponibil în acest browser.'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(CLIPS_STORE)) {
        db.createObjectStore(CLIPS_STORE, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains(RECOVERY_STORE)) {
        db.createObjectStore(RECOVERY_STORE)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error || new Error('Nu s-a putut deschide stocarea locală audio.'))
  })
}

export async function saveAudioClip(clip: StoredAudioClip): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLIPS_STORE, 'readwrite')
    tx.objectStore(CLIPS_STORE).put(clip)
    tx.oncomplete = () => resolve()
    tx.onerror = () => {
      const err = tx.error
      if (err?.name === 'QuotaExceededError') {
        reject(new Error('Spațiul local de stocare al browserului este plin. Șterge înregistrări vechi pentru a elibera spațiu.'))
      } else {
        reject(err || new Error('Nu s-a putut salva fișierul audio local.'))
      }
    }
  })
}

export async function getAudioClip(id: string): Promise<StoredAudioClip | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(CLIPS_STORE, 'readonly')
      const req = tx.objectStore(CLIPS_STORE).get(id)
      req.onsuccess = () => resolve((req.result as StoredAudioClip) || null)
      req.onerror = () => reject(req.error)
    })
  } catch {
    return null
  }
}

async function readClips(): Promise<StoredAudioClip[]> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLIPS_STORE, 'readonly')
    const req = tx.objectStore(CLIPS_STORE).getAll()
    req.onsuccess = () => resolve((req.result as StoredAudioClip[]) || [])
    req.onerror = () => reject(req.error)
  })
}

export async function listAudioClips(): Promise<StoredAudioClip[]> {
  try {
    const items = await readClips()
    return items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
  } catch {
    return []
  }
}

/** The songs that recordings are tied to. Rejects when the recordings cannot be read. */
export async function songsWithRecordings(): Promise<Set<string>> {
  const clips = await readClips()
  return new Set(clips.flatMap((clip) => clip.songId ?? []))
}

export async function deleteAudioClip(id: string): Promise<void> {
  const db = await openDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(CLIPS_STORE, 'readwrite')
    tx.objectStore(CLIPS_STORE).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

export async function saveRecoveryRecording(blob: Blob): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(RECOVERY_STORE, 'readwrite')
      tx.objectStore(RECOVERY_STORE).put({ blob, savedAt: new Date().toISOString() }, RECOVERY_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
  } catch {
    // Non-fatal
  }
}

export async function getRecoveryRecording(): Promise<{ blob: Blob; savedAt: string } | null> {
  try {
    const db = await openDb()
    return await new Promise((resolve) => {
      const tx = db.transaction(RECOVERY_STORE, 'readonly')
      const req = tx.objectStore(RECOVERY_STORE).get(RECOVERY_KEY)
      req.onsuccess = () => resolve(req.result || null)
      req.onerror = () => resolve(null)
    })
  } catch {
    return null
  }
}

export async function clearRecoveryRecording(): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve) => {
      const tx = db.transaction(RECOVERY_STORE, 'readwrite')
      tx.objectStore(RECOVERY_STORE).delete(RECOVERY_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => resolve()
    })
  } catch {
    // ignore
  }
}

export async function getStorageUsageInfo(): Promise<{ usedMB: number; quotaMB: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null
  try {
    const est = await navigator.storage.estimate()
    return {
      usedMB: Math.round(((est.usage || 0) / (1024 * 1024)) * 10) / 10,
      quotaMB: Math.round((est.quota || 0) / (1024 * 1024)),
    }
  } catch {
    return null
  }
}
