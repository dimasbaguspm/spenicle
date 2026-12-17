import { CircleAlert, CircleCheck, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { useApiError } from '@/shared/hooks/use-api-error'
import { cn } from '@/shared/lib/cn'
import { setStatusSink, type StatusAction, type StatusReport } from '@/shared/lib/status'

/** One line on screen: what it says, whether it is a thing done or a thing refused, and one way back. */
type Item = {
  id: number
  tone: 'done' | 'failed'
  text: string
  action?: StatusAction | undefined
}

/** How long a line stays: long enough to read twice, short enough not to sit over the next thing. */
const doneFor = 4_000
const failedFor = 8_000
/** A line with something to press stays put: an undo a person was still reaching for is a bug. */
const undoFor = 10_000
/** Three at once is a stack a phone can still show without covering the screen it is about. */
const keep = 3

/**
 * Where a write answers back. A form shows its own sentence for a refusal it expected, and a
 * screen that navigates away is its own confirmation, so this host covers the writes that stay
 * put and the failures nothing else would have said out loud.
 */
export function StatusProvider({ children }: { children: ReactNode }) {
  const translate = useApiError()
  const latest = useRef(translate)
  const [items, setItems] = useState<Item[]>([])
  const counted = useRef(0)

  useEffect(() => {
    latest.current = translate
  }, [translate])

  const push = useCallback((item: Omit<Item, 'id'>) => {
    counted.current += 1
    setItems((current) => [...current, { ...item, id: counted.current }].slice(-keep))
  }, [])

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id))
  }, [])

  useEffect(() => {
    setStatusSink((report: StatusReport) => {
      push(
        report.tone === 'done'
          ? { tone: 'done', text: report.message, action: report.action }
          : { tone: 'failed', text: latest.current(report.error) },
      )
    })

    return () => {
      setStatusSink(undefined)
    }
  }, [push])

  return (
    <>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--bottom-bar,0px)_+_3rem)] z-[70] flex flex-col items-center gap-2 px-4"
      >
        {items.map((item) => (
          <StatusCard key={item.id} item={item} onDismiss={dismiss} />
        ))}
      </div>
    </>
  )
}

function StatusCard({ item, onDismiss }: { item: Item; onDismiss: (id: number) => void }) {
  const { t } = useTranslation()

  useEffect(() => {
    const timer = window.setTimeout(
      () => {
        onDismiss(item.id)
      },
      item.action === undefined ? (item.tone === 'failed' ? failedFor : doneFor) : undoFor,
    )

    return () => {
      window.clearTimeout(timer)
    }
  }, [item.id, item.tone, item.action, onDismiss])

  const failed = item.tone === 'failed'
  const Icon = failed ? CircleAlert : CircleCheck

  return (
    <div
      className={cn(
        'ui-status-card pointer-events-auto flex w-full max-w-md items-start gap-2 rounded-md border px-3 py-2 text-sm shadow-lg',
        failed
          ? 'border-danger/60 bg-surface-raised text-danger'
          : 'border-border bg-surface-raised text-text',
      )}
    >
      <Icon
        className="ui-status-icon mt-0.5 size-4 shrink-0"
        aria-hidden="true"
        strokeWidth={1.75}
      />
      <span className="min-w-0 flex-1 leading-snug">{item.text}</span>
      {item.action === undefined ? null : (
        <button
          type="button"
          onClick={() => {
            item.action?.onSelect()
            onDismiss(item.id)
          }}
          className="text-accent hover:text-accent focus-visible:ring-accent shrink-0 rounded text-[0.8125rem] font-medium underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
        >
          {item.action.label}
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          onDismiss(item.id)
        }}
        aria-label={t('common.close')}
        className="text-text-faint hover:text-text focus-visible:ring-accent -m-1 shrink-0 rounded p-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
      >
        <X className="size-3.5" aria-hidden="true" strokeWidth={2} />
      </button>
    </div>
  )
}
