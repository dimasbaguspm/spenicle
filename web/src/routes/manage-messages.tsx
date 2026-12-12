import { useDeferredValue, useEffect, useState } from 'react'
import { Link, useNavigate, useSearch } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { buttonStyles } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { useApiError } from '@/hooks/use-api-error'
import { useMessages } from '@/hooks/queries/use-intake'
import { deeplink } from '@/lib/deeplink'
import { cn } from '@/lib/cn'
import { MessageList, useMessagesCopy } from '@/modules'

/** The mailbox as a thing a person reads: newest first, searched by subject, sender or body. */
export function MessagesPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useMessagesCopy()
  const search = useSearch({ from: '/manage/messages' })
  const navigate = useNavigate({ from: '/manage/messages' })
  const [text, setText] = useState(search.q ?? '')
  const [status, setStatus] = useState('')
  const query = useDeferredValue(text.trim())
  const watch = search.watch ?? ''

  useEffect(() => {
    if ((search.q ?? '') === query) {
      return
    }

    const next: { q?: string; watch?: string } = {}

    if (query !== '') {
      next.q = query
    }

    if (search.watch !== undefined) {
      next.watch = search.watch
    }

    void navigate({ search: next, replace: true })
  }, [navigate, query, search.q, search.watch])

  const messages = useMessages({
    limit: 50,
    ...(query === '' ? {} : { q: query }),
    ...(watch === '' ? {} : { watch }),
    ...(status === '' ? {} : { status: status as 'captured' | 'skipped' | 'failed' | 'gone' }),
  })

  const rows = messages.data?.messages ?? []
  const filtered = query !== '' || watch !== '' || status !== ''

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link {...deeplink.settingsWatchlist()} className={cn(buttonStyles({ tone: 'quiet' }))}>
            {t('message.watchlist')}
          </Link>
        }
      />

      <Panel className="overflow-hidden">
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <TextInput
              aria-label={t('message.search')}
              placeholder={t('message.search')}
              value={text}
              className="w-full sm:max-w-80"
              onChange={(event) => {
                setText(event.target.value)
              }}
            />
            <SegmentGroup
              value={status}
              onValueChange={setStatus}
              options={[
                { value: '', label: t('message.filter.all') },
                { value: 'captured', label: t('message.status.captured') },
                { value: 'skipped', label: t('message.status.skipped') },
                { value: 'failed', label: t('message.status.failed') },
              ]}
            />
          </div>

          {watch === '' ? null : (
            <div className="flex flex-wrap items-center gap-2">
              <span className="border-border text-text-muted inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
                {t('message.filteredBy', { pattern: watch })}
                <button
                  type="button"
                  aria-label={t('message.clearFilter')}
                  className="text-text-faint hover:text-text"
                  onClick={() => {
                    const next: { q?: string } = {}

                    if (search.q !== undefined) {
                      next.q = search.q
                    }

                    void navigate({ search: next, replace: true })
                  }}
                >
                  <X className="size-3" aria-hidden="true" strokeWidth={2} />
                </button>
              </span>
            </div>
          )}
        </div>

        {rows.length === 0 ? (
          <div className="border-border border-t px-4 py-8 text-center sm:px-6">
            <Text as="p" tone="muted">
              {messages.isPending
                ? t('intake.loading')
                : (apiError(messages.error ?? null) ??
                  (filtered ? t('message.searchEmpty') : t('message.empty')))}
            </Text>
          </div>
        ) : (
          <div className="border-border border-t">
            <MessageList messages={rows} />
          </div>
        )}
      </Panel>
    </div>
  )
}
