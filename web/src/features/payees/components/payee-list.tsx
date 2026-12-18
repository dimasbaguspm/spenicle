import { Link } from '@tanstack/react-router'
import { ChevronRight, Tag, Wallet } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'

import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { resolveAppearance, AppearanceTile } from '@/features/appearance'

import type { PayeeRow } from '../model/row'

const columns = 'sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)_minmax(0,1fr)_1rem]'

/**
 * Every payee, one row each: the name is the subject, the defaults it carries sit beside it on a
 * desk and as small chips on a phone, and the chevron says the row opens.
 */
export function PayeeList({ rows }: { rows: readonly PayeeRow[] }) {
  const { t } = useTranslation()

  return (
    <>
      <div
        className={`text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:grid ${columns}`}
      >
        <span className="min-w-0">{t('payee.list.singular')}</span>
        <span className="min-w-0">{t('payee.list.defaultAccountColumn')}</span>
        <span className="min-w-0">{t('payee.list.defaultCategoryColumn')}</span>
        <span aria-hidden="true" />
      </div>

      <List variant="divided">
        {rows.map((row) => {
          const hasAccount = row.account !== absent
          const hasCategory = row.category !== absent
          const noDefaults = !hasAccount && !hasCategory

          return (
            <ListItem key={row.ref}>
              <Link
                {...deeplink.payee(row.ref)}
                className={`hover:bg-surface-raised/60 grid grid-cols-[minmax(0,1fr)_1rem] items-center gap-x-3 gap-y-1.5 px-4 py-3 text-sm transition-colors sm:px-6 ${columns}`}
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
                  <span className="min-w-0 flex-1 space-y-1">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="text-text truncate">{row.name}</span>
                      {row.archived ? (
                        <span className="text-text-muted border-border inline-block shrink-0 rounded-full border px-2 py-0.5 text-[0.6875rem]">
                          {t('status.archived')}
                        </span>
                      ) : null}
                    </span>

                    <span className="flex flex-wrap items-center gap-1.5 sm:hidden">
                      {noDefaults ? (
                        <Text as="span" tone="caption" className="text-text-faint">
                          {t('payee.row.noDefaults')}
                        </Text>
                      ) : (
                        <>
                          {hasAccount ? (
                            <span className="border-border/70 bg-surface-sunken/40 text-text-muted inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[0.6875rem]">
                              <Wallet className="size-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{row.account}</span>
                            </span>
                          ) : null}
                          {hasCategory ? (
                            <span className="border-border/70 bg-surface-sunken/40 text-text-muted inline-flex max-w-full items-center gap-1 truncate rounded-full border px-2 py-0.5 text-[0.6875rem]">
                              <Tag className="size-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{row.category}</span>
                            </span>
                          ) : null}
                        </>
                      )}
                    </span>
                  </span>
                </span>

                <Text
                  as="span"
                  tone="body"
                  className="text-text-muted hidden min-w-0 truncate sm:block"
                >
                  {hasAccount ? row.account : t('payee.fields.none')}
                </Text>
                <Text
                  as="span"
                  tone="body"
                  className="text-text-muted hidden min-w-0 truncate sm:block"
                >
                  {hasCategory ? row.category : t('payee.fields.none')}
                </Text>
                <ChevronRight
                  className="text-text-faint size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
              </Link>
            </ListItem>
          )
        })}
      </List>
    </>
  )
}
