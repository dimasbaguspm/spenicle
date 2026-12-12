import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Trash2 } from 'lucide-react'

import { Link } from '@tanstack/react-router'

import { Button } from '@/components/primitives/button'
import { Panel } from '@/components/primitives/panel'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { SwitchInput } from '@/components/primitives/switch-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { deeplink } from '@/lib/deeplink'

export type WatchRow = { kind: 'sender' | 'subject'; pattern: string; enabled: boolean }

type WatchKind = WatchRow['kind']

/**
 * What the poll searches for, one row per watch: switch it off to stop searching for it without
 * losing the pattern, or remove it altogether. Each change is the whole list, saved at once.
 */
export function WatchlistPanel({
  enabled,
  watchlist,
  connected,
  summary,
  pending,
  errors,
  onEnabled,
  onWatchlist,
  onPoll,
}: {
  enabled: boolean
  watchlist: readonly WatchRow[]
  connected: boolean
  /** the last run's counts, as one line, or nothing when it has never run */
  summary: string | undefined
  pending: { save: boolean; poll: boolean }
  errors: { save: string | undefined; poll: string | undefined }
  onEnabled: (next: boolean) => void
  onWatchlist: (next: WatchRow[]) => void
  onPoll: () => void
}) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<WatchKind>('sender')
  const [pattern, setPattern] = useState('')

  const active = watchlist.filter((watch) => watch.enabled).length

  const add = () => {
    const trimmed = pattern.trim().toLowerCase()
    if (trimmed === '') {
      return
    }

    if (watchlist.some((watch) => watch.kind === kind && watch.pattern === trimmed)) {
      setPattern('')

      return
    }

    onWatchlist([...watchlist, { kind, pattern: trimmed, enabled: true }])
    setPattern('')
  }

  return (
    <Panel>
      <section className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <Text as="p" tone="section">
              {t('intake.watchlist')}
            </Text>
            <Text as="p" tone="caption" className="text-text-muted max-w-prose">
              {t('intake.watchlistBody')}
            </Text>
          </div>
          <SwitchInput checked={enabled} label={t('intake.poll')} onCheckedChange={onEnabled} />
        </div>

        {watchlist.length === 0 ? (
          <Text as="p" tone="caption" className="text-text-faint">
            {t('intake.noWatch')}
          </Text>
        ) : (
          <ul className="divide-border divide-y">
            {watchlist.map((watch) => (
              <li
                key={`${watch.kind}:${watch.pattern}`}
                className="flex items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span className="border-border text-text-muted shrink-0 rounded border px-1.5 py-0.5 text-[0.625rem] tracking-[0.1em] uppercase">
                  {watch.kind === 'sender' ? t('intake.kind.sender') : t('intake.kind.subject')}
                </span>
                <span className="text-text min-w-0 flex-1 truncate font-mono text-sm">
                  <Link
                    {...deeplink.messages()}
                    search={{ watch: watch.pattern }}
                    className="hover:text-accent underline-offset-4 hover:underline"
                  >
                    {watch.pattern}
                  </Link>
                </span>
                <SwitchInput
                  checked={watch.enabled}
                  label={t('intake.enable')}
                  onCheckedChange={(next) => {
                    onWatchlist(
                      watchlist.map((item) =>
                        item.kind === watch.kind && item.pattern === watch.pattern
                          ? { ...item, enabled: next }
                          : item,
                      ),
                    )
                  }}
                />
                <button
                  type="button"
                  aria-label={t('intake.remove')}
                  className="text-text-faint hover:text-danger focus-visible:ring-accent/40 shrink-0 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
                  onClick={() => {
                    onWatchlist(
                      watchlist.filter(
                        (item) => !(item.kind === watch.kind && item.pattern === watch.pattern),
                      ),
                    )
                  }}
                >
                  <Trash2 className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="border-border space-y-3 border-t pt-4">
          <SegmentGroup
            value={kind}
            onValueChange={(next) => {
              setKind(next === 'subject' ? 'subject' : 'sender')
            }}
            options={[
              { value: 'sender', label: t('intake.kind.sender') },
              { value: 'subject', label: t('intake.kind.subject') },
            ]}
          />

          <div className="flex flex-col gap-2 sm:flex-row">
            <TextInput
              aria-label={t('intake.pattern')}
              placeholder={kind === 'sender' ? 'bank.example' : 'invoice'}
              value={pattern}
              className="w-full"
              onChange={(event) => {
                setPattern(event.target.value)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  add()
                }
              }}
            />
            <Button
              tone="quiet"
              loading={pending.save}
              disabled={pattern.trim() === ''}
              onClick={add}
            >
              {t('intake.add')}
            </Button>
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {kind === 'sender' ? t('intake.senderHint') : t('intake.subjectHint')}
          </Text>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button loading={pending.poll} disabled={!connected || active === 0} onClick={onPoll}>
            {t('credential.pollNow')}
          </Button>
          {summary === undefined ? null : (
            <Text as="span" tone="caption" className="text-text-muted">
              {summary}
            </Text>
          )}
        </div>

        {[errors.save, errors.poll].map((message) =>
          message === undefined ? null : (
            <Text key={message} as="p" tone="caption" className="text-danger" role="alert">
              {message}
            </Text>
          ),
        )}
      </section>
    </Panel>
  )
}
