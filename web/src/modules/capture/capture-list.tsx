import { Link } from '@tanstack/react-router'

import { Text } from '@/components/primitives/text'

import { captureRow, type CaptureLike } from './row'

/** The inbox as one screen section: it owns the row rhythm and knows nothing about fetching. */
export function CaptureList({ rows }: { rows: readonly CaptureLike[] }) {
  return (
    <ul className="border-border/70 divide-border/70 divide-y border-t">
      {rows.map((capture) => {
        const row = captureRow(capture)

        return (
          <li key={row.ref}>
            <Link
              to="/manage/captures/$ref"
              params={{ ref: row.ref }}
              className="hover:bg-surface-raised/40 flex items-center gap-3 px-1 py-3 text-sm transition-colors"
            >
              <Text as="span" tone="figure" className="text-text-muted w-32 shrink-0 text-xs">
                {row.time}
              </Text>
              <span className="min-w-0 flex-1 truncate">
                <span className="text-text-muted border-border inline-block max-w-full truncate rounded-full border px-2 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase">
                  {row.kind}
                </span>
              </span>
              <Text
                as="span"
                tone="caption"
                className={`${row.statusTone} uppercase tracking-[0.12em]`}
              >
                {row.status}
              </Text>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
