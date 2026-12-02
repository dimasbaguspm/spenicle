import { useTranslation } from 'react-i18next'
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { deeplink } from '@/lib/deeplink'
import { useSessions } from '@/hooks/queries/use-sessions'
import { useTokenList } from '@/hooks/queries/use-tokens'
import { useAccessCopy } from '@/modules'

/**
 * The access index: two kinds of credential, said side by side so the difference is the page. A
 * session is the browser — root, cookie, one row per device. A token is an agent — scoped, bearer,
 * and unable to reach this screen's own calls.
 */
export function AccessPage() {
  const { t } = useTranslation()
  const copy = useAccessCopy()

  const sessions = useSessions()
  const tokens = useTokenList()

  const live = (sessions.data ?? []).filter((session) => session.revoked_at === undefined)
  const liveTokens = (tokens.data?.tokens ?? []).filter((token) => token.revoked_at === undefined)

  const rows = [
    {
      to: deeplink.accessSessions(),
      label: t('access.sessions'),
      caption: t('access.index.sessionsCaption'),
      count: sessions.isSuccess ? `${String(live.length)} live` : '',
    },
    {
      to: deeplink.accessTokens(),
      label: t('access.tokens'),
      caption: t('access.index.tokensCaption'),
      count: tokens.isSuccess ? `${String(liveTokens.length)} live` : '',
    },
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel className="divide-border divide-y">
        {rows.map((row) => (
          <Link
            key={row.label}
            {...row.to}
            className="hover:bg-surface-raised/60 flex items-center justify-between gap-4 px-5 py-4 transition-colors sm:px-6"
          >
            <span className="min-w-0 space-y-0.5">
              <Text as="span" tone="section" className="block">
                {row.label}
              </Text>
              <Text as="span" tone="caption" className="text-text-muted block">
                {row.caption}
              </Text>
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <Text as="span" tone="caption" className="text-text-faint">
                {row.count}
              </Text>
              <ArrowRight className="text-text-faint size-3.5" aria-hidden="true" strokeWidth={2} />
            </span>
          </Link>
        ))}
      </Panel>
    </div>
  )
}
