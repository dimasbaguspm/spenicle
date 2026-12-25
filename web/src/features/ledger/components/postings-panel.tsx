import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'

import type { Entry } from '@/shared/api/types'
import { Anchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { formatMoney, scaleForCurrency, type MoneyScale } from '@/shared/lib/money'
import { accountName, isCategoryKind, isMoneyKind, type AccountIndex } from '@/shared/lib/account'

import { AccountGlyph } from './entry-glyph'

/** One native posting figure at a currency scale. */
export function postingFigure(posting: { amount_minor: string }, scale: MoneyScale): string {
  return formatMoney(posting.amount_minor, scale.units).toDisplay()
}

/** One posting as a readable row: account, signed figure, optional human exchange-rate note. */
function postingLine(
  posting: Entry['postings'][number],
  accounts: AccountIndex,
  scale: MoneyScale,
  occurredOn: string,
  t: TFunction,
) {
  const account = accounts.get(posting.account_ref)
  const kind = account?.kind ?? ''
  const outgoing = BigInt(posting.amount_minor) < 0n
  const fx = posting.fx_rate
  const fxSource = posting.fx_source

  const fxText =
    fx === undefined || fxSource === 'identity'
      ? undefined
      : fxSource === 'manual'
        ? t('entry.postings.fxManual', { rate: fx })
        : fxSource === 'ecb'
          ? t('entry.postings.fxEcb', { rate: fx, date: occurredOn })
          : fxSource === 'cached'
            ? t('entry.postings.fxCached', { rate: fx })
            : t('entry.postings.fx', { rate: fx })

  return {
    ref: posting.account_ref,
    account,
    name: accountName(account),
    rawKind: kind,
    to: isMoneyKind(kind)
      ? ('/manage/accounts/$ref' as const)
      : isCategoryKind(kind)
        ? ('/manage/categories/$ref' as const)
        : undefined,
    amount: postingFigure(posting, scale),
    outgoing,
    fxText,
  }
}

/**
 * The plain-language breakdown of an entry: which accounts moved and which categories explain it.
 * The accounting sides and raw columns live under Technical details.
 */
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
  const nativeScale = scaleForCurrency(entry.currency || scale.currency, scale)
  const lines = (entry.postings ?? []).map((posting) =>
    postingLine(posting, accounts, nativeScale, entry.occurred_on, t),
  )
  const sections = [
    {
      key: 'accounts',
      label: t('entry.postings.accounts'),
      rows: lines.filter((line) => !isCategoryKind(line.rawKind)),
    },
    {
      key: 'categories',
      label: t('entry.postings.categories'),
      rows: lines.filter((line) => isCategoryKind(line.rawKind)),
    },
  ].filter((section) => section.rows.length > 0)

  return (
    <Panel>
      <PanelBody gap="4">
        <PanelHead
          eyebrow={t('entry.postings.eyebrow')}
          action={
            <Text as="p" tone="caption" className="text-text-faint">
              {t('entry.postings.lines', {
                count: lines.length,
                currency: nativeScale.currency,
              })}
            </Text>
          }
        />

        {sections.map((section) => (
          <div key={section.key} className="space-y-2">
            <Text as="p" tone="section" className="text-text-faint">
              {section.label}
            </Text>
            <List className="border-border divide-border divide-y rounded-md border">
              {section.rows.map((line) => (
                <ListItem
                  key={`${line.ref}-${line.amount}-${line.fxText ?? ''}`}
                  className="flex flex-wrap items-center gap-3 px-3 py-2.5 text-sm"
                >
                  <AccountGlyph account={line.account} size="xs" />
                  <span className="min-w-0 flex-1">
                    <span className="text-text block truncate">
                      {line.to === undefined ? (
                        line.name
                      ) : (
                        <Anchor to={line.to} params={{ ref: line.ref }}>
                          {line.name}
                        </Anchor>
                      )}
                    </span>
                    {line.fxText === undefined ? null : (
                      <Text as="span" tone="caption" className="text-text-faint block">
                        {line.fxText}
                      </Text>
                    )}
                  </span>
                  <Text
                    as="span"
                    tone="figure"
                    className={`w-36 shrink-0 text-right ${line.outgoing ? 'text-text-muted' : 'text-success'}`}
                  >
                    {line.amount}
                  </Text>
                </ListItem>
              ))}
            </List>
          </div>
        ))}
      </PanelBody>
    </Panel>
  )
}
