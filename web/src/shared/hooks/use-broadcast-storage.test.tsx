import { act, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { useBroadcastStorage } from './use-broadcast-storage'

class FakeChannel {
  static instances: FakeChannel[] = []
  listeners = new Set<(event: MessageEvent<unknown>) => void>()
  posted: unknown[] = []
  closed = false

  constructor(public name: string) {
    FakeChannel.instances.push(this)
  }

  addEventListener(_type: string, listener: (event: MessageEvent<unknown>) => void) {
    this.listeners.add(listener)
  }

  removeEventListener(_type: string, listener: (event: MessageEvent<unknown>) => void) {
    this.listeners.delete(listener)
  }

  postMessage(data: unknown) {
    this.posted.push(data)
    for (const instance of FakeChannel.instances) {
      if (instance !== this && !instance.closed) {
        for (const listener of instance.listeners) {
          listener({ data } as MessageEvent<unknown>)
        }
      }
    }
  }

  close() {
    this.closed = true
  }
}

let storage = new Map<string, string>()

function renderPair() {
  let first: readonly [string, (next: string | ((current: string) => string)) => void] | undefined
  let second: readonly [string, (next: string | ((current: string) => string)) => void] | undefined

  function First() {
    first = useBroadcastStorage(
      'spenicle.theme',
      (raw) => raw ?? 'default',
      (value) => (value === 'default' ? null : value),
    )
    return null
  }

  function Second() {
    second = useBroadcastStorage(
      'spenicle.theme',
      (raw) => raw ?? 'default',
      (value) => (value === 'default' ? null : value),
    )
    return null
  }

  render(
    <>
      <First />
      <Second />
    </>,
  )

  return {
    first: () => {
      if (first === undefined) throw new Error('first did not render')
      return first
    },
    second: () => {
      if (second === undefined) throw new Error('second did not render')
      return second
    },
  }
}

beforeEach(() => {
  storage = new Map<string, string>()
  const fakeStorage = {
    get length() {
      return storage.size
    },
    clear() {
      storage.clear()
    },
    getItem(key: string) {
      return storage.get(key) ?? null
    },
    key(index: number) {
      return [...storage.keys()][index] ?? null
    },
    removeItem(key: string) {
      storage.delete(key)
    },
    setItem(key: string, value: string) {
      storage.set(key, value)
    },
  } satisfies Storage
  Object.defineProperty(window, 'localStorage', { configurable: true, value: fakeStorage })
  vi.stubGlobal('localStorage', fakeStorage)
  FakeChannel.instances = []
  vi.stubGlobal('BroadcastChannel', FakeChannel)
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('useBroadcastStorage', () => {
  it('writes localStorage, broadcasts, and updates another tab without the storage event', () => {
    const pair = renderPair()

    expect(pair.first()[0]).toBe('default')

    act(() => {
      pair.first()[1]('midnight')
    })

    expect(window.localStorage.getItem('spenicle.theme')).toBe('midnight')
    expect(pair.first()[0]).toBe('midnight')
    expect(pair.second()[0]).toBe('midnight')
    expect(FakeChannel.instances[0]?.posted).toStrictEqual([
      { key: 'spenicle.theme', raw: 'midnight' },
    ])
  })

  it('removes the stored value when serialised to null and broadcasts the clear', () => {
    window.localStorage.setItem('spenicle.theme', 'midnight')
    const pair = renderPair()

    act(() => {
      pair.first()[1]('default')
    })

    expect(window.localStorage.getItem('spenicle.theme')).toBeNull()
    expect(pair.first()[0]).toBe('default')
    expect(pair.second()[0]).toBe('default')
    expect(FakeChannel.instances[0]?.posted).toStrictEqual([{ key: 'spenicle.theme', raw: null }])
  })

  it('ignores messages for other keys and malformed payloads', () => {
    const pair = renderPair()
    const listener = FakeChannel.instances[1]?.listeners.values().next().value as
      | ((event: MessageEvent<unknown>) => void)
      | undefined

    expect(listener).toBeTypeOf('function')
    listener?.({ data: { key: 'spenicle.other', raw: 'x' } } as MessageEvent<unknown>)
    listener?.({ data: { key: 'spenicle.theme', raw: 42 } } as MessageEvent<unknown>)
    expect(pair.first()[0]).toBe('default')
  })

  it('falls back to storage events when BroadcastChannel is unavailable', () => {
    vi.stubGlobal('BroadcastChannel', null)
    const pair = renderPair()

    act(() => {
      window.dispatchEvent(
        new StorageEvent('storage', { key: 'spenicle.theme', newValue: 'rainfall' }),
      )
    })

    expect(pair.first()[0]).toBe('rainfall')
    expect(pair.second()[0]).toBe('rainfall')
  })
})
