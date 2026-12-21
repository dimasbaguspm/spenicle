/// <reference lib="webworker" />

import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching'
import { NavigationRoute, registerRoute } from 'workbox-routing'

import {
  base64UrlToBytes,
  clickTarget,
  localizeNotification,
  parseActions,
  parsePayload,
  safePath,
} from './sw-copy'
import { parseDeviceMessage, readDevicePrefs, writeDevicePrefs } from './sw-push'

type PrecacheManifest = Parameters<typeof precacheAndRoute>[0]

// oxlint-disable-next-line eslint/no-underscore-dangle -- Workbox injects the manifest at this exact token
declare let self: ServiceWorkerGlobalScope & { __WB_MANIFEST: PrecacheManifest }

const fallbackTitle = 'Spenicle'
const runtimeCacheName = 'spenicle-runtime-v1'

cleanupOutdatedCaches()
// oxlint-disable-next-line eslint/no-underscore-dangle -- Workbox injects the manifest at this exact token
precacheAndRoute(self.__WB_MANIFEST)
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), {
    denylist: [/^\/api\//],
  }),
)

async function cacheFirst(request: Request): Promise<Response> {
  const cache = await caches.open(runtimeCacheName)
  const cached = await cache.match(request)

  if (cached !== undefined) {
    return cached
  }

  const response = await fetch(request)

  if (response.ok) {
    await cache.put(request, response.clone())
  }

  return response
}

registerRoute(
  ({ request, url }) =>
    request.method === 'GET' &&
    url.origin === self.location.origin &&
    (url.pathname.startsWith('/palettes/') ||
      url.pathname.endsWith('.woff2') ||
      /\/(engine|three)-[^/]+\.js$/.test(url.pathname)),
  ({ request }) => cacheFirst(request),
)

self.addEventListener('message', (event) => {
  const data = event.data as { type?: unknown } | null

  if (data?.type === 'SKIP_WAITING') {
    void self.skipWaiting()
    return
  }

  const patch = parseDeviceMessage(event.data)

  if (patch !== null) {
    event.waitUntil(writeDevicePrefs(patch))
  }
})

self.addEventListener('push', (event) => {
  const payload = parsePayload(event.data)
  const tag = typeof payload.tag === 'string' && payload.tag !== '' ? payload.tag : undefined
  const parsedActions = parseActions(payload.actions)

  event.waitUntil(
    (async () => {
      const prefs = await readDevicePrefs()
      const localized = localizeNotification(payload, parsedActions, prefs.locale)
      const actionUrls = Object.fromEntries(
        localized.actions.map((item) => [item.action, item.url]),
      )

      const options: NotificationOptions & { timestamp: number } = {
        body: localized.body,
        icon: `/palettes/${prefs.palette}/icon-192.png`,
        badge: `/palettes/${prefs.palette}/badge-96.png`,
        lang: prefs.locale,
        timestamp: Date.now(),
        ...(tag === undefined ? {} : { tag, renotify: true }),
        ...(localized.actions.length === 0
          ? {}
          : {
              actions: localized.actions.map((item) => ({
                action: item.action,
                title: item.title,
              })),
            }),
        data: { url: safePath(payload.url), actionUrls },
      }

      await self.registration.showNotification(localized.title || fallbackTitle, options)
    })(),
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
