// @vitest-environment node

import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiError } from './error'
import { apiFetch } from './fetch'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function hangingFetch() {
  return vi.fn<(request: Request) => Promise<Response>>(
    (request: Request) =>
      new Promise<Response>((_, reject) => {
        request.signal.addEventListener('abort', () => {
          reject(new DOMException('aborted', 'AbortError'))
        })
      }),
  )
}

describe('apiFetch', () => {
  it('maps a timeout to a timeout ApiError', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', hangingFetch())

    const caught = apiFetch('/api/entries', { timeoutMs: 50 }).catch((error: unknown) => error)

    await vi.advanceTimersByTimeAsync(50)
    const error = await caught

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ name: 'ApiError', code: 'timeout', status: 0 })
  })

  it('keeps a caller abort as an abort, not a timeout', async () => {
    vi.stubGlobal('fetch', hangingFetch())

    const controller = new AbortController()
    const pending = apiFetch('/api/entries', { signal: controller.signal })
    controller.abort()

    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('passes a normal response through', async () => {
    const response = new Response('{}', { status: 200 })
    vi.stubGlobal(
      'fetch',
      vi.fn<() => Promise<Response>>(() => Promise.resolve(response)),
    )

    await expect(apiFetch('/api/entries')).resolves.toBe(response)
  })

  it('gives uploads the longer transfer budget', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', hangingFetch())

    const caught = apiFetch('/api/captures', { method: 'POST', body: new FormData() }).catch(
      (error: unknown) => error,
    )

    await vi.advanceTimersByTimeAsync(15_000)
    let settled = false
    void caught.then(() => {
      settled = true

      return true
    })
    await Promise.resolve()
    expect(settled).toBe(false)

    await vi.advanceTimersByTimeAsync(105_000)
    expect(await caught).toMatchObject({ code: 'timeout' })
  })
})
