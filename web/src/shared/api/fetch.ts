import { ApiError } from './error'

const defaultTimeoutMs = 15_000
const transferTimeoutMs = 120_000
const uploadPaths = new Set(['/api/captures', '/api/imports', '/api/icons'])

type ApiFetchInit = RequestInit & { timeoutMs?: number }

function origin(): string {
  const candidate = globalThis.location?.origin

  return candidate !== undefined && candidate !== '' && candidate !== 'null'
    ? candidate
    : 'http://localhost'
}

function toRequest(input: RequestInfo | URL, init: RequestInit | undefined): Request {
  if (input instanceof Request) {
    return init === undefined ? input : new Request(input, init)
  }

  return new Request(new URL(typeof input === 'string' ? input : input.href, origin()), init)
}

function timeoutFor(request: Request): number {
  const path = new URL(request.url, origin()).pathname

  if (request.method !== 'GET' && uploadPaths.has(path)) {
    return transferTimeoutMs
  }

  if (path.endsWith('/artifact') || path.endsWith('/download')) {
    return transferTimeoutMs
  }

  return defaultTimeoutMs
}

/** The one fetch wrapper: same-origin requests get a timeout, and a caller's abort still wins. */
export async function apiFetch(input: RequestInfo | URL, init?: ApiFetchInit): Promise<Response> {
  const { timeoutMs, ...requestInit } = init ?? {}
  const request = toRequest(input, requestInit)
  const limit = timeoutMs ?? timeoutFor(request)
  const controller = new AbortController()
  let timedOut = false

  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, limit)

  const onAbort = () => {
    controller.abort()
  }

  if (request.signal.aborted) {
    controller.abort()
  } else {
    request.signal.addEventListener('abort', onAbort, { once: true })
  }

  try {
    return await fetch(new Request(request, { signal: controller.signal }))
  } catch (error) {
    if (timedOut) {
      throw new ApiError(0, 'timeout', `request timed out after ${limit.toString()}ms`, undefined)
    }

    throw error
  } finally {
    clearTimeout(timer)
    request.signal.removeEventListener('abort', onAbort)
  }
}
