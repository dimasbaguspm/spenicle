import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Inbox, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Link } from '@tanstack/react-router'

import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { Panel } from '@/shared/ui/primitives/panel'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Skeleton } from '@/shared/ui/primitives/skeleton'
import { SwitchInput } from '@/shared/ui/primitives/switch-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { deeplink } from '@/shared/lib/deeplink'

export type WatchRow = { kind: 'sender' | 'subject'; pattern: string; enabled: boolean }

type WatchKind = WatchRow['kind']

const maxWatches = 50

/**
 * What the poll searches for: one row per watch, each switchable without losing its pattern, and
 * one focused add dialog under the header. Every change saves the whole list at once.
 */
export function WatchlistPanel({
  enabled,
  watchlist,
  connected,
  loading,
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
  loading: boolean
  /** the last run's counts, as one line, or nothing when it has never run */
  summary: string | undefined
  pending: { save: boolean; poll: boolean }
  errors: { load: string | undefined; save: string | undefined; poll: string | undefined }
  onEnabled: (next: boolean) => void
  onWatchlist: (next: WatchRow[]) => void
  onPoll: () => void
}) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<WatchKind>('sender')
  const [pattern, setPattern] = useState('')
  const [addOpen, setAddOpen] = useState(false)
  const formID = 'mail-watch-add-form'

  const active = watchlist.filter((watch) => watch.enabled).length
  const full = watchlist.length >= maxWatches

  const add = () => {
    const trimmed = pattern.trim().toLowerCase()
    if (trimmed === '' || full) {
      return
    }

    if (!watchlist.some((watch) => watch.kind === kind && watch.pattern === trimmed)) {
      onWatchlist([...watchlist, { kind, pattern: trimmed, enabled: true }])
    }

    setPattern('')
    setAddOpen(false)
  }

  return (
    <Panel>
      <section className="space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1 basis-64 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <Text as="h2" tone="title" className="text-xl">
                {t('intake.watchlist')}
              </Text>
              <span className="border-border bg-surface-sunken text-text-muted rounded-full border px-2 py-0.5 font-mono text-[0.625rem]">
                {t('intake.watchCount', { active, total: watchlist.length, max: maxWatches })}
              </span>
            </div>
            <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
              {t('intake.watchlistBody')}
            </Text>
          </div>

          <Dialog
            open={addOpen}
            onOpenChange={setAddOpen}
            title={t('intake.addWatchTitle')}
            description={t('intake.addWatchBody')}
            trigger={
              <Button tone="quiet" size="sm" leadingIcon={Plus} disabled={full}>
                {t('intake.addWatch')}
              </Button>
            }
            footer={
              <Button
                type="submit"
                form={formID}
                size="sm"
                loading={pending.save}
                disabled={pattern.trim() === '' || full}
              >
                {t('intake.add')}
              </Button>
            }
          >
            <form
              id={formID}
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault()
                add()
              }}
            >
              <div className="space-y-1.5">
                <Text
                  as="p"
                  tone="caption"
                  className="text-text-muted text-[0.6875rem] font-medium tracking-[0.14em] uppercase"
                >
                  {t('intake.kindLabel')}
                </Text>
                <SegmentGroup
                  block
                  value={kind}
                  onValueChange={(next) => {
                    setKind(next === 'subject' ? 'subject' : 'sender')
                  }}
                  options={[
                    { value: 'sender', label: t('intake.kind.sender') },
                    { value: 'subject', label: t('intake.kind.subject') },
                  ]}
                />
              </div>

              <Field label={t('intake.pattern')}>
                <TextInput
                  aria-label={t('intake.pattern')}
                  placeholder={t(
                    kind === 'sender' ? 'intake.senderPlaceholder' : 'intake.subjectPlaceholder',
                  )}
                  value={pattern}
                  disabled={full}
                  onChange={(event) => {
                    setPattern(event.target.value)
                  }}
                />
              </Field>

              <Text as="p" tone="caption" className="text-text-faint">
                {full
                  ? t('intake.maxWatches', { max: maxWatches })
                  : kind === 'sender'
                    ? t('intake.senderHint')
                    : t('intake.subjectHint')}
              </Text>
            </form>
          </Dialog>
        </div>

        {[errors.load, errors.save].map((message) =>
          message === undefined ? null : (
            <Text key={message} as="p" tone="caption" className="text-danger" role="alert">
              {message}
            </Text>
          ),
        )}

        {loading ? (
          <div
            className="border-border divide-border divide-y rounded-lg border"
            aria-hidden="true"
          >
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-3 px-3 py-3">
                <Skeleton className="h-5 w-14" />
                <Skeleton className="h-3 flex-1" />
                <Skeleton className="h-5 w-9" />
              </div>
            ))}
          </div>
        ) : watchlist.length === 0 ? (
          <div className="border-border bg-surface-sunken/40 flex items-start gap-3 rounded-lg border border-dashed px-4 py-4">
            <span className="border-border bg-surface text-text-muted flex size-8 shrink-0 items-center justify-center rounded-full border">
              <Inbox className="size-4" aria-hidden="true" strokeWidth={1.75} />
            </span>
            <div className="min-w-0">
              <Text as="p" tone="body" className="font-medium">
                {t('intake.noWatchTitle')}
              </Text>
              <Text as="p" tone="caption" className="text-text-muted mt-1">
                {t('intake.noWatch')}
              </Text>
            </div>
          </div>
        ) : (
          <ul className="border-border divide-border divide-y overflow-hidden rounded-lg border">
            {watchlist.map((watch) => (
              <li
                key={`${watch.kind}:${watch.pattern}`}
                className="hover:bg-surface-raised/40 flex items-center gap-3 px-3 py-2.5 transition-colors"
              >
                <span className="border-border text-text-muted w-16 shrink-0 rounded border px-1.5 py-0.5 text-center text-[0.625rem] tracking-[0.1em] uppercase">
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
                  hideLabel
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

        <div className="border-border bg-surface-sunken/40 flex flex-wrap items-center justify-between gap-4 rounded-lg border p-3.5">
          <div className="min-w-0 space-y-1.5">
            <SwitchInput
              checked={enabled}
              label={t('intake.poll')}
              disabled={watchlist.length === 0}
              onCheckedChange={onEnabled}
            />
            <Text
              as="p"
              tone="caption"
              className={summary === undefined ? 'text-text-muted' : 'text-text'}
            >
              {summary ??
                (!connected
                  ? t('intake.needConnection')
                  : active === 0
                    ? t('intake.needWatch')
                    : t('intake.pollReady'))}
            </Text>
          </div>

          <Button
            leadingIcon={RefreshCw}
            loading={pending.poll}
            disabled={!connected || active === 0}
            onClick={onPoll}
          >
            {t('intake.pollNow')}
          </Button>
        </div>

        {errors.poll === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger" role="alert">
            {errors.poll}
          </Text>
        )}
      </section>
    </Panel>
  )
}
