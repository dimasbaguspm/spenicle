import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import { deeplink } from '@/shared/lib/deeplink'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { resolveAppearance, AppearanceTile } from '@/features/appearance'

import { payeeCaption, type PayeeRow } from '../model/row'

/**
 * Every payee, one row each, laid out like the register: a column strip, the same grid, the same
 * hover. The name is the subject, the defaults are the detail, and a retired name says so.
 */
export function PayeeList({ rows }: { rows: readonly PayeeRow[] }) {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="min-w-0 flex-1">{t('payee.list.singular')}</span>
        <span className="w-32 shrink-0 text-right">{t('payee.list.statusColumn')}</span>
      </div>

      <List variant="divided">
        {rows.map((row) => (
          <ListItem key={row.ref}>
            <Link
              {...deeplink.payee(row.ref)}
              className="hover:bg-surface-raised/60 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-4 py-3 text-sm transition-colors sm:grid-cols-[minmax(0,1fr)_8rem] sm:px-6"
            >
              <span className="flex min-w-0 items-center gap-3">
                <AppearanceTile
                  value={resolveAppearance(row.metadata, {
                    entity: 'payee',
                    seed: row.ref,
                  })}
                  name={row.name}
                  size="sm"
                />
                <span className="min-w-0 space-y-0.5">
                  <span className="text-text block truncate">{row.name}</span>
                  <Text as="span" tone="caption" className="text-text-faint block">
                    {payeeCaption(row, t)}
                  </Text>
                </span>
              </span>
              <span className="justify-self-end">
                {row.archived ? (
                  <span className="text-text-muted border-border inline-block rounded-full border px-2 py-0.5 text-[0.6875rem]">
                    {t('status.archived')}
                  </span>
                ) : (
                  <Text as="span" tone="caption" className="text-text-faint">
                    {t('status.active')}
                  </Text>
                )}
              </span>
            </Link>
          </ListItem>
        ))}
      </List>
    </>
  )
}
