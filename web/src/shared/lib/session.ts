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
