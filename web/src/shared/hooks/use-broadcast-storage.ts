import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'

export const broadcastChannelName = 'spenicle.sync'

type SyncMessage = { key: string; raw: string | null }

function isSyncMessage(value: unknown): value is SyncMessage {
  if (typeof value !== 'object' || value === null || !('key' in value) || !('raw' in value)) {
    return false
  }

  const message = value as { key?: unknown; raw?: unknown }

  return (
    typeof message.key === 'string' && (message.raw === null || typeof message.raw === 'string')
  )
}

function readRaw(key: string): string | null {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

/**
 * One browser-local preference with BroadcastChannel sync: a write persists to localStorage, tells
 * every other same-origin tab immediately, and the storage event stays as a fallback for browsers
 * without BroadcastChannel or a tab that has not mounted the channel yet.
 */
export function useBroadcastStorage<T>(
  key: string,
  parse: (raw: string | null) => T,
  serialize: (value: T) => string | null,
): readonly [T, Dispatch<SetStateAction<T>>] {
  const parseRef = useRef(parse)
  const serializeRef = useRef(serialize)
  const [value, setValue] = useState<T>(() => parse(readRaw(key)))
  const valueRef = useRef(value)
  const lastRaw = useRef<string | null>(readRaw(key))
  const channelRef = useRef<BroadcastChannel | null>(null)

  useEffect(() => {
    parseRef.current = parse
    serializeRef.current = serialize
  }, [parse, serialize])

  useEffect(() => {
    const apply = (raw: string | null) => {
      if (lastRaw.current === raw) {
        return
      }

      lastRaw.current = raw
      const next = parseRef.current(raw)
      valueRef.current = next
      setValue(next)
    }

    let channel: BroadcastChannel | null = null

    if (typeof BroadcastChannel === 'function') {
      try {
        channel = new BroadcastChannel(broadcastChannelName)
        channel.addEventListener('message', (event: MessageEvent<unknown>) => {
          if (!isSyncMessage(event.data) || event.data.key !== key) {
            return
          }

          apply(event.data.raw)
        })
        channelRef.current = channel
      } catch {
        channel = null
      }
    }

    const onStorage = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) {
        return
      }

      apply(event.key === null ? null : event.newValue)
    }

    window.addEventListener('storage', onStorage)

    return () => {
      window.removeEventListener('storage', onStorage)

      if (channel !== null) {
        channel.close()

        if (channelRef.current === channel) {
          channelRef.current = null
        }
      }
    }
  }, [key])

  const set = useCallback<Dispatch<SetStateAction<T>>>(
    (nextOrUpdater) => {
      const current = valueRef.current
      const next =
        typeof nextOrUpdater === 'function'
          ? (nextOrUpdater as (current: T) => T)(current)
          : nextOrUpdater

      valueRef.current = next
      setValue(next)

      const raw = serializeRef.current(next)
      lastRaw.current = raw

      try {
        if (raw === null) {
          window.localStorage.removeItem(key)
        } else {
          window.localStorage.setItem(key, raw)
        }
      } catch {
        /* storage can refuse writes; the live state and broadcast still move */
      }

      channelRef.current?.postMessage({ key, raw } satisfies SyncMessage)
    },
    [key],
  )

  return [value, set] as const
}
