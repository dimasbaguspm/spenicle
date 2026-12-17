import { storageKeys } from '@/shared/constant/storage'

export type PushSupport = 'supported' | 'insecure' | 'ios-install' | 'unsupported'

export type PushSubscriptionPayload = {
  endpoint: string
  keys: { p256dh: string; auth: string }
}

const readyTimeoutMs = 3_000

function isIOS(): boolean {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

function isStandalone(): boolean {
  const legacy = (navigator as Navigator & { standalone?: boolean }).standalone === true
  const media =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(display-mode: standalone)').matches

  return legacy || media
}

export function pushSupport(): PushSupport {
  if (window.isSecureContext === false) {
    return 'insecure'
  }

  if (isIOS() && !isStandalone()) {
    return 'ios-install'
  }

  if (
    !('serviceWorker' in navigator) ||
    !('PushManager' in window) ||
    !('Notification' in window)
  ) {
    return 'unsupported'
  }

  return 'supported'
}

export function notificationPermission(): NotificationPermission {
  if (typeof Notification === 'undefined') {
    return 'default'
  }

  return Notification.permission
}

export function urlBase64ToUint8Array(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = window.atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))

  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index)
  }

  return bytes
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = ''

  for (const byte of bytes) {
    binary += String.fromCharCode(byte)
  }

  return window.btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function subscriptionPayload(subscription: PushSubscription): PushSubscriptionPayload {
  const json = subscription.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth

  if (p256dh === undefined || auth === undefined) {
    throw new Error('push subscription is missing its keys')
  }

  return { endpoint: subscription.endpoint, keys: { p256dh, auth } }
}

export async function subscriptionMatchesKey(
  subscription: PushSubscription,
  publicKey: string,
): Promise<boolean> {
  const raw = subscription.options.applicationServerKey

  if (raw === null || raw === undefined) {
    return false
  }

  return bytesToBase64Url(new Uint8Array(raw)) === publicKey
}

function withTimeout<T>(promise: Promise<T>, fallback: T): Promise<T> {
  return new Promise<T>((resolve) => {
    const timer = window.setTimeout(() => {
      resolve(fallback)
    }, readyTimeoutMs)

    void promise
      .then((value) => {
        window.clearTimeout(timer)

        return resolve(value)
      })
      .catch(() => {
        window.clearTimeout(timer)

        return resolve(fallback)
      })
  })
}

export async function currentPushSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    return null
  }

  const registration = await withTimeout(navigator.serviceWorker.ready, null)

  if (registration === null) {
    return null
  }

  return registration.pushManager.getSubscription()
}

export async function subscribeWithKey(publicKey: string): Promise<PushSubscription> {
  const registration = await navigator.serviceWorker.ready
  const existing = await registration.pushManager.getSubscription()

  if (existing !== null && (await subscriptionMatchesKey(existing, publicKey))) {
    return existing
  }

  if (existing !== null) {
    await existing.unsubscribe()
  }

  return registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
}

export function readSubscriptionRef(): string | null {
  try {
    return window.localStorage.getItem(storageKeys.pushSubscription)
  } catch {
    return null
  }
}

export function rememberSubscriptionRef(ref: string | null): void {
  try {
    if (ref === null) {
      window.localStorage.removeItem(storageKeys.pushSubscription)
    } else {
      window.localStorage.setItem(storageKeys.pushSubscription, ref)
    }
  } catch {
    /* storage may be refused; the server row still exists */
  }
}
