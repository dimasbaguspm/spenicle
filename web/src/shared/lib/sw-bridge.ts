import type { Language } from '@/shared/i18n'
import type { PaletteId } from '@/shared/theme/palettes'

type DeviceMessage =
  | { type: 'SET_PALETTE'; palette: PaletteId }
  | { type: 'SET_LOCALE'; locale: Language }

/** The service worker cannot read localStorage; tell its IndexedDB when the device preference moves. */
export function postToServiceWorker(message: DeviceMessage): void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return
  }

  const candidate = navigator.serviceWorker.controller ?? undefined
  // oxlint-disable-next-line unicorn/require-post-message-target-origin -- ServiceWorker.postMessage takes one argument
  candidate?.postMessage(message)

  void (async () => {
    try {
      const registration = await navigator.serviceWorker.ready
      const active = registration.active ?? undefined
      // oxlint-disable-next-line unicorn/require-post-message-target-origin -- ServiceWorker.postMessage takes one argument
      active?.postMessage(message)
    } catch {
      /* no worker yet: the next ready registration gets the value when it activates */
    }
  })()
}
