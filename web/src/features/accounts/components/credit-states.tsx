import { useTranslation } from 'react-i18next'

import type { Account } from '@/shared/api/types'
import { formatMoney, type MoneyScale } from '@/shared/lib/money'
import { absent } from '@/shared/lib/text'
import { Fact, Facts } from '@/shared/ui/primitives/facts'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

const dayValue = (value: string | undefined) =>
  value === undefined || value === '' ? absent : value

export function CreditStates({ account, scale }: { account: Account; scale: MoneyScale }) {
  const { t } = useTranslation()
  const card = account.credit
  if (card === undefined) {
    return null
  }

  const figure = (minor: string | undefined) =>
    minor === undefined ? absent : formatMoney(minor, scale.units).toDisplay(scale.currency)

  return (
    <Panel pad="md">
      <Text as="p" tone="caption" className="text-text-faint mb-3 tracking-[0.16em] uppercase">
        {t('account.credit.title')}
      </Text>
      <Facts className="grid gap-4 sm:grid-cols-4 sm:gap-6">
        <Fact label={t('account.credit.available')} value={figure(card.available_minor)} />
        <Fact label={t('account.credit.onHold')} value={figure(card.on_hold_minor)} />
        <Fact label={t('account.credit.used')} value={figure(card.used_minor)} />
        <Fact label={t('account.credit.limit')} value={figure(card.limit_minor)} />
        <Fact
          label={t('account.credit.statementBalance')}
          value={figure(card.statement_balance_minor)}
        />
        <Fact label={t('account.credit.statementOn')} value={dayValue(card.statement_on)} />
        <Fact label={t('account.credit.dueOn')} value={dayValue(card.due_on)} />
      </Facts>
    </Panel>
  )
}
