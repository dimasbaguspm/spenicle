export type DeviceLocale = 'en' | 'id'

export type PushPayload = {
  kind?: unknown
  title?: unknown
  body?: unknown
  url?: unknown
  tag?: unknown
  actions?: unknown
}

export type PushAction = {
  action: string
  title: string
  url: string
}

const fallbackUrl = '/settings/notifications'
const copy = {
  en: {
    captureTitle: 'Capture ready',
    entryTitle: 'Entry posted',
    captureBody: 'A new capture is ready to review.',
    entryBody: 'A new entry was added to your ledger.',
    testBody: 'Notifications are working on this device.',
    review: 'Review',
    draft: 'Draft',
    view: 'View',
    edit: 'Edit',
  },
  id: {
    captureTitle: 'Tangkapan siap ditinjau',
    entryTitle: 'Entri tercatat',
    captureBody: 'Tangkapan baru siap ditinjau.',
    entryBody: 'Entri baru ditambahkan ke buku besar.',
    testBody: 'Notifikasi berfungsi di perangkat ini.',
    review: 'Tinjau',
    draft: 'Draf',
    view: 'Lihat',
    edit: 'Ubah',
  },
} as const

const actionLabels: Record<string, keyof (typeof copy)['en']> = {
  Review: 'review',
  Draft: 'draft',
  View: 'view',
  Edit: 'edit',
}

export function parsePayload(data: PushMessageData | null): PushPayload {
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

export function parseActions(raw: unknown): PushAction[] {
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

export function localizeNotification(
  payload: PushPayload,
  actions: readonly PushAction[],
  locale: DeviceLocale,
): { title: string; body: string; actions: PushAction[] } {
  const fallbackTitle =
    typeof payload.title === 'string' && payload.title !== '' ? payload.title : 'Spenicle'
  const fallbackBody = typeof payload.body === 'string' ? payload.body : ''

  if (locale !== 'id') {
    return { title: fallbackTitle, body: fallbackBody, actions: [...actions] }
  }

  const words = copy.id
  const english = copy.en
  const kind = typeof payload.kind === 'string' ? payload.kind : ''

  let title = fallbackTitle
  let body = fallbackBody

  if (kind === 'capture_ready' || fallbackTitle === english.captureTitle) {
    title = words.captureTitle
    if (fallbackBody === english.captureBody) body = words.captureBody
  } else if (kind === 'entry_posted' || fallbackTitle === english.entryTitle) {
    title = words.entryTitle
    if (fallbackBody === english.entryBody) body = words.entryBody
  } else if (kind === 'test' || fallbackBody === english.testBody) {
    if (fallbackBody === english.testBody) body = words.testBody
  }

  return {
    title,
    body,
    actions: actions.map((item) => {
      const key = actionLabels[item.title]

      return key === undefined ? { ...item } : { ...item, title: words[key] }
    }),
  }
}

export function clickTarget(data: unknown, action: string): string {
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

export function safePath(raw: unknown): string {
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

export function base64UrlToBytes(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4)
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const bytes = new Uint8Array(new ArrayBuffer(raw.length))

  for (let index = 0; index < raw.length; index += 1) {
    bytes[index] = raw.charCodeAt(index)
  }

  return bytes
}
