import { storageKeys } from '@/shared/constant/storage'

const key = storageKeys.signedIn

/**
 * Whether this browser has a session is the server's decision, not ours: the credential is an
 * HttpOnly cookie no script can read. This flag is the client's memory of the last answer, so a
 * route guard can decide synchronously; a `401` clears it and sends the shell back to the login
 * screen. It is not a secret and grants nothing on its own.
 */
export function hasSession(): boolean {
  return localStorage.getItem(key) === 'yes'
}

export function markSession(): void {
  localStorage.setItem(key, 'yes')
}

export function clearSession(): void {
  localStorage.removeItem(key)
}

/**
 * Google sign-in returns from the server as a full-page redirect: the cookie is HttpOnly, so the
 * server adds `?google=signed-in` to the landing URL. Consume it before the router mounts so the
 * guard sees the same answer the password form writes, and drop the marker from the URL.
 */
export function adoptGoogleReturn(): void {
  const url = new URL(window.location.href)
  const result = url.searchParams.get('google')

  if (result === 'signed-in') {
    markSession()
    url.searchParams.delete('google')
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)

    return
  }

  if (
    url.pathname === '/' &&
    (result === 'unlinked' || result === 'denied' || result === 'failed')
  ) {
    clearSession()
  }
}
