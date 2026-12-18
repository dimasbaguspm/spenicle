import { isPaletteId, defaultPalette, type PaletteId } from '@/shared/theme/palettes'

import type { DeviceLocale } from './sw-copy'
export type DevicePrefs = { palette: PaletteId; locale: DeviceLocale }

const dbName = 'spenicle-device'
const storeName = 'prefs'
const prefsKey = 'device'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, 1)

    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore(storeName)
    })
    request.addEventListener('success', () => {
      resolve(request.result)
    })
    request.addEventListener('error', () => {
      reject(request.error)
    })
  })
}

export async function readDevicePrefs(): Promise<DevicePrefs> {
  const fallback: DevicePrefs = { palette: defaultPalette, locale: 'en' }

  if (typeof indexedDB === 'undefined') {
    return fallback
  }

  try {
    const db = await openDb()
    const value = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly')
      const request = tx.objectStore(storeName).get(prefsKey)
      request.addEventListener('success', () => {
        resolve(request.result)
      })
      request.addEventListener('error', () => {
        reject(request.error)
      })
    })
    db.close()

    if (typeof value !== 'object' || value === null) {
      return fallback
    }

    const record = value as { palette?: unknown; locale?: unknown }

    return {
      palette: isPaletteId(typeof record.palette === 'string' ? record.palette : null)
        ? (record.palette as PaletteId)
        : defaultPalette,
      locale: record.locale === 'id' ? 'id' : 'en',
    }
  } catch {
    return fallback
  }
}

export async function writeDevicePrefs(patch: Partial<DevicePrefs>): Promise<void> {
  if (typeof indexedDB === 'undefined') {
    return
  }

  try {
    const next = { ...(await readDevicePrefs()), ...patch }
    const db = await openDb()

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite')
      tx.objectStore(storeName).put(next, prefsKey)
      tx.addEventListener('complete', () => {
        resolve()
      })
      tx.addEventListener('error', () => {
        reject(tx.error)
      })
    })
    db.close()
  } catch {
    /* preferences are best-effort; the Spenicle defaults always render */
  }
}

export function parseDeviceMessage(raw: unknown): Partial<DevicePrefs> | null {
  if (typeof raw !== 'object' || raw === null) {
    return null
  }

  const data = raw as { type?: unknown; palette?: unknown; locale?: unknown }

  if (
    data.type === 'SET_PALETTE' &&
    typeof data.palette === 'string' &&
    isPaletteId(data.palette)
  ) {
    return { palette: data.palette }
  }

  if (data.type === 'SET_LOCALE' && (data.locale === 'en' || data.locale === 'id')) {
    return { locale: data.locale }
  }

  return null
}
