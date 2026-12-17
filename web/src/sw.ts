/// <reference lib="webworker" />

import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

type PrecacheManifest = Parameters<typeof precacheAndRoute>[0]

// oxlint-disable-next-line eslint/no-underscore-dangle -- Workbox injects the manifest at this exact token
declare let self: ServiceWorkerGlobalScope & { __WB_MANIFEST: PrecacheManifest }

type PushPayload = {
  title?: unknown
  body?: unknown
  url?: unknown
  tag?: unknown
  actions?: unknown
}

type PushAction = {
  action: string
  title: string
  url: string
}

const fallbackTitle = 'Spenicle'
const fallbackUrl = '/settings/notifications'

cleanupOutdatedCaches()
// oxlint-disable-next-line eslint/no-underscore-dangle -- Workbox injects the manifest at this exact token
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//],
  }),
)

self.addEventListener('message', (event) => {
  const data = event.data as { type?: unknown } | null

  if (data?.type === 'SKIP_WAITING') {
    void self.skipWaiting()
  }
})

self.addEventListener('push', (event) => {
  const payload = parsePayload(event.data)
  const tag = typeof payload.tag === 'string' && payload.tag !== '' ? payload.tag : undefined
  const actions = parseActions(payload.actions)
  const actionUrls = Object.fromEntries(actions.map((item) => [item.action, item.url]))

  event.waitUntil(
    self.registration.showNotification(
      typeof payload.title === 'string' && payload.title !== '' ? payload.title : fallbackTitle,
      {
        body: typeof payload.body === 'string' ? payload.body : '',
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        ...(tag === undefined ? {} : { tag }),
        ...(actions.length === 0
          ? {}
          : { actions: actions.map((item) => ({ action: item.action, title: item.title })) }),
        data: { url: safePath(payload.url), actionUrls },
      },
    ),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = clickTarget(event.notification.data, event.action)

  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = windows[0]

      if (client !== undefined && 'focus' in client) {
        const focused = await client.focus()

        if (await navigateOpenClient(focused, target)) {
          return
        }

        if ('navigate' in focused) {
          try {
            await focused.navigate(target)
          } catch {
            /* a client that cannot navigate still got focused */
          }
        }

        return
      }

      await self.clients.openWindow(target)
    })(),
  )
})

self.addEventListener('pushsubscriptionchange', (event) => {
  const extendable = event as ExtendableEvent

  extendable.waitUntil(
    (async () => {
      try {
        const response = await fetch('/api/notifications', { credentials: 'same-origin' })

        if (!response.ok) {
          return
        }

        const body = (await response.json()) as { vapid_public_key?: unknown }
        const key = body.vapid_public_key

        if (typeof key !== 'string' || key === '') {
          return
        }

        const subscription = await self.registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: base64UrlToBytes(key),
        })
        const json = subscription.toJSON()
        const p256dh = json.keys?.p256dh
        const auth = json.keys?.auth

        if (p256dh === undefined || auth === undefined) {
          return
        }

        await fetch('/api/notifications/subscriptions', {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: subscription.endpoint, keys: { p256dh, auth } }),
        })
      } catch {
        /* the next app open re-registers the subscription */
      }
    })(),
  )
})

function navigateOpenClient(client: WindowClient, target: string): Promise<boolean> {
  return new Promise((resolve) => {
    const channel = new MessageChannel()
    const timer = self.setTimeout(() => {
      resolve(false)
    }, 250)
    channel.port1.addEventListener(
      'message',
      () => {
        self.clearTimeout(timer)
        channel.port1.close()
        resolve(true)
      },
      { once: true },
    )
    channel.port1.start()

    try {
      client.postMessage({ type: 'SPENICLE_NAVIGATE', url: target }, [channel.port2])
    } catch {
      self.clearTimeout(timer)
      resolve(false)
    }
  })
}

function parseActions(raw: unknown): PushAction[] {
  if (!Array.isArray(raw)) {
    return []
  }

  const out: PushAction[] = []

  for (const item of raw) {
    if (typeof item !== 'object' || item === null) {
      continue
    }

    const record = item as Record<string, unknown>

    if (
      typeof record.action !== 'string' ||
      !/^[a-zA-Z0-9_-]{1,32}$/.test(record.action) ||
      typeof record.title !== 'string' ||
      record.title.trim() === '' ||
      record.title.length > 30 ||
      typeof record.url !== 'string' ||
      out.some((existing) => existing.action === record.action)
    ) {
      continue
    }

    out.push({ action: record.action, title: record.title.trim(), url: safePath(record.url) })

    if (out.length === 2) {
      break
    }
  }

  return out
}

function clickTarget(data: unknown, action: string): string {
  if (typeof data !== 'object' || data === null) {
    return fallbackUrl
  }

  const record = data as { url?: unknown; actionUrls?: unknown }

  if (action !== '' && typeof record.actionUrls === 'object' && record.actionUrls !== null) {
    const url = (record.actionUrls as Record<string, unknown>)[action]

    if (typeof url === 'string') {
      return safePath(url)
    }
  }

  return safePath(record.url)
}

function parsePayload(data: PushMessageData | null): PushPayload {
  if (data === null) {
    return {}
  }

  try {
    const parsed: unknown = data.json()

    if (typeof parsed === 'object' && parsed !== null) {
      return parsed as PushPayload
    }
  } catch {
    /* a payload that is not JSON falls back to the product name */
  }

  return {}
}

function safePath(raw: unknown): string {
  if (typeof raw !== 'string' || !raw.startsWith('/') || raw.startsWith('//')) {
    return fallbackUrl
  }

  try {
    const resolved = new URL(raw, self.location.origin)

    if (resolved.origin !== self.location.origin) {
      return fallbackUrl
    }

    return resolved.pathname + resolved.search + resolved.hash
  } catch {
    return fallbackUrl
  }
}

function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))

  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index)
  }

  return bytes
}
