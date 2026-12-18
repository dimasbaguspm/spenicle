import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { deeplink } from '@/shared/lib/deeplink'
import { cn } from '@/shared/lib/cn'

import type { RuleRow } from '../model/row'

/**
 * Every rule, oldest first: the pattern the text has to hold, where it is looked for, and the
 * category it answers with. Archived rules stay in the list, dimmed, because the reason a rule was
 * retired is worth as much as the rule.
 */
export function RuleList({ rows }: { rows: readonly RuleRow[] }) {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="min-w-0 flex-1">{t('rule.list.patternColumn')}</span>
        <span className="w-40 shrink-0">{t('rule.list.matchesColumn')}</span>
        <span className="w-40 shrink-0">{t('rule.form.category')}</span>
        <span className="w-24 shrink-0" />
      </div>

      <List variant="divided">
        {rows.map((row) => (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.rule(row.ref)}
              className="hover:bg-surface-raised/60 flex items-center gap-3 px-4 py-3 text-sm transition-colors sm:grid sm:grid-cols-[minmax(0,1fr)_10rem_10rem_3rem] sm:px-6"
            >
              <span className="min-w-0 flex-1 space-y-0.5">
                <span
                  className={cn(
                    'block truncate font-mono',
                    row.archived ? 'text-text-faint' : 'text-text',
                  )}
                >
                  {row.pattern}
                </span>
                <Text as="span" tone="caption" className="text-text-faint block sm:hidden">
                  {row.matches} - {row.category}
                </Text>
              </span>

              <Text as="span" tone="caption" className="text-text-muted hidden sm:block">
                {row.matches}
              </Text>

              <Text as="span" tone="caption" className="text-text-muted hidden sm:block">
                {row.category}
              </Text>

              <span className="flex shrink-0 items-center justify-end">
                {row.archived ? (
                  <Text as="span" tone="caption" className="text-text-faint">
                    {t('status.archived')}
                  </Text>
                ) : null}
              </span>
            </Link>
          </ListItem>
        ))}
      </List>
    </>
  )
}
