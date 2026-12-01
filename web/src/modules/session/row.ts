import type { Session } from '@/api/types'
import { DateFormat, formatDate } from '@/lib/date'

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
function deviceOf(agent: string | undefined): string {
  if (agent === undefined || agent === '') {
    return 'An unnamed client'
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
            ? 'A script'
            : 'A browser'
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

  return platform === '' ? browser : `${browser} on ${platform}`
}

export function sessionRow(session: Session): SessionRow {
  return {
    ref: session.ref ?? '',
    device: deviceOf(session.user_agent),
    opened: formatDate(session.created_at, DateFormat.Timestamp),
    lastUsed: formatDate(session.last_used_at, DateFormat.Timestamp),
    expires: formatDate(session.expires_at, DateFormat.Timestamp),
    isRevoked: session.revoked_at !== undefined,
  }
}
