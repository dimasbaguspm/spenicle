import type { TFunction } from 'i18next'

import type { Session } from '@/shared/api/types'
import { DateFormat, formatDate } from '@/shared/lib/date'

/** One device, already answered: what it is called, whether it still opens, and when it last did. */
export type SessionRow = {
  ref: string
  device: string
  opened: string
  lastUsed: string
  expires: string
  /** a revoked row keeps its place in the journal, and its revoke button is gone */
  isRevoked: boolean
}

/** A user agent is not a device name, so the browser and the platform are pulled out of it. */
function deviceOf(agent: string | undefined, t: TFunction): string {
  if (agent === undefined || agent === '') {
    return t('access.sessionDetail.unnamedClient')
  }

  const browser = /Firefox\//.test(agent)
    ? 'Firefox'
    : /Edg\//.test(agent)
      ? 'Edge'
      : /Chrome\//.test(agent)
        ? 'Chrome'
        : /Safari\//.test(agent)
          ? 'Safari'
          : /Spenicle|curl|Go-http-client/.test(agent)
            ? t('access.sessionDetail.scriptClient')
            : t('access.sessionDetail.browserClient')
  const platform = /iPhone|iPad/.test(agent)
    ? 'iOS'
    : /Android/.test(agent)
      ? 'Android'
      : /Mac OS X/.test(agent)
        ? 'macOS'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Linux/.test(agent)
            ? 'Linux'
            : ''

  return platform === '' ? browser : t('access.sessionDetail.onPlatform', { browser, platform })
}

export function sessionRow(session: Session, t: TFunction): SessionRow {
  return {
    ref: session.ref ?? '',
    device: deviceOf(session.user_agent, t),
    opened: formatDate(session.created_at, DateFormat.Timestamp),
    lastUsed: formatDate(session.last_used_at, DateFormat.Timestamp),
    expires: formatDate(session.expires_at, DateFormat.Timestamp),
    // the field is `omitempty` on the wire, so absence — not a value — is what "still open" means
    isRevoked: (session.revoked_at ?? '') !== '',
  }
}

/**
 * Whether one device answers a search. The label is derived from the user agent, so "android" finds
 * a phone the same way "chrome" finds a browser — which is what a person hunting their own sign-ins
 * actually types.
 */
export function sessionMatches(row: SessionRow, query: string): boolean {
  const needle = query.trim().toLowerCase()

  if (needle === '') {
    return true
  }

  return [row.device, row.lastUsed, row.opened].join(' ').toLowerCase().includes(needle)
}
