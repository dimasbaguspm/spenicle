import { Link } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Icon } from '@/shared/ui/primitives/icon'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import {
  accountName,
  isCategoryKind,
  isMoneyKind,
  kindIcon,
  type AccountIndex,
} from '@/shared/lib/account'

/** One posting of an entry: which account, whether that account holds money or classifies it. */
function postingLine(
  posting: Entry['postings'][number],
  accounts: AccountIndex,
  scale: MoneyScale,
) {
  const account = accounts.get(posting.account_ref)
  const kind = account?.kind ?? ''
  const amount = formatMoney(posting.amount_minor, scale.units)
  const role = isMoneyKind(kind) ? 'money' : isCategoryKind(kind) ? 'category' : kind

  return {
    ref: posting.account_ref,
    name: accountName(account),
    kind: kind === '' ? absent : kind,
    rawKind: kind,
    role,
    to: isMoneyKind(kind)
      ? ('/manage/accounts/$ref' as const)
      : isCategoryKind(kind)
        ? ('/manage/categories/$ref' as const)
        : undefined,
    amount: amount.toDisplay(),
    outgoing: amount.isNegative(),
    fx:
      posting.fx_rate === undefined
        ? undefined
        : {
            rate: posting.fx_rate,
            source: posting.fx_source,
          },
  }
}

/** The two sides, told apart: what left an account, and what arrived in another. */
export function PostingsPanel({
  entry,
  accounts,
  scale,
}: {
  entry: Entry
  accounts: AccountIndex
  scale: MoneyScale
}) {
  const { t } = useTranslation()
  const postings = (entry.postings ?? []).map((posting) => postingLine(posting, accounts, scale))
  const sides = [
    {
      key: 'out',
      label: t('entry.postings.outOf'),
      rows: postings.filter((line) => line.outgoing),
    },
    { key: 'in', label: t('entry.postings.into'), rows: postings.filter((line) => !line.outgoing) },
  ]

  return (
    <Panel>
      <PanelBody gap="4">
        <PanelHead
          eyebrow={t('entry.postings.eyebrow')}
          action={
            <Text as="p" tone="caption" className="text-text-faint">
              {t('entry.postings.sides', { count: postings.length, currency: scale.currency })}
            </Text>
          }
        />

        {sides.map((side) =>
          side.rows.length === 0 ? null : (
            <div key={side.key} className="space-y-2">
              <Text as="p" tone="section" className="text-text-faint">
                {side.label}
              </Text>
              <List className="border-border divide-border divide-y rounded-md border">
                {side.rows.map((posting) => (
                  <ListItem
                    key={posting.ref}
                    className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"
                  >
                    <Icon
                      as={kindIcon(posting.rawKind)}
                      size="sm"
                      variant="muted"
                      aria-hidden="true"
                    />
                    <span className="text-text min-w-0 flex-1 truncate">
                      {posting.to === undefined ? (
                        posting.name
                      ) : (
                        <Link
                          to={posting.to}
                          params={{ ref: posting.ref }}
                          className="hover:text-accent underline-offset-4 hover:underline"
                        >
                          {posting.name}
                        </Link>
                      )}
                      {posting.fx === undefined ? null : (
                        <Text as="span" tone="caption" className="text-text-faint block">
                          {posting.fx.source === undefined
                            ? t('entry.postings.fx', { rate: posting.fx.rate })
                            : t('entry.postings.fxSource', {
                                rate: posting.fx.rate,
                                source: posting.fx.source,
                              })}
                        </Text>
                      )}
                    </span>
                    <Text
                      as="span"
                      tone="caption"
                      className="text-text-faint tracking-wide uppercase"
                    >
                      {posting.kind}
                    </Text>
                    <Text
                      as="span"
                      tone="figure"
                      className={`w-32 shrink-0 text-right ${posting.outgoing ? 'text-text-muted' : 'text-success'}`}
                    >
                      {posting.amount}
                    </Text>
                  </ListItem>
                ))}
              </List>
            </div>
          ),
        )}

        <Text as="p" tone="caption" className="text-text-faint">
          {t('entry.postings.note')}
        </Text>
      </PanelBody>
    </Panel>
  )
}
