import {
  ArrowLeftRight,
  ReceiptText,
  Sparkles,
  Store,
  Tag,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import { StepIntro, StepSpread } from './step-spread'

type ExampleType = 'expense' | 'income' | 'transfer'

type SideCard = {
  kind: 'account' | 'category'
  name: string
  amount: string
}

type Example = {
  sentence: string
  explain: string
  left: SideCard
  right: SideCard
  payee?: { name: string; caption: string } | undefined
}

function ExampleCard({ card }: { card: SideCard }) {
  const { t } = useTranslation()
  const Icon: LucideIcon = card.kind === 'account' ? Wallet : Tag

  return (
    <div className="border-border bg-surface/75 min-w-0 space-y-2 rounded-lg border p-3.5">
      <div className="flex items-center gap-2">
        <Icon className="text-accent size-3.5 shrink-0" aria-hidden="true" strokeWidth={1.75} />
        <Text as="p" tone="section" className="text-text-faint">
          {t(`onboarding.words.${card.kind}`)}
        </Text>
      </div>
      <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <Text as="p" tone="body" className="min-w-0 font-medium break-words sm:text-sm">
          {card.name}
        </Text>
        <Text as="span" tone="figure" className="shrink-0 text-xs sm:text-sm">
          {card.amount}
        </Text>
      </div>
    </div>
  )
}

/** Step 1: the four words every screen uses, taught with one concrete ledger sentence. */
export function ModelStep() {
  const { t } = useTranslation()
  const [type, setType] = useState<ExampleType>('expense')

  const bca = t('onboarding.examples.bca')
  const food = t('onboarding.examples.food')
  const shop = t('onboarding.examples.shop')
  const gaji = t('onboarding.examples.income')
  const employer = t('onboarding.examples.employer')
  const savings = t('onboarding.examples.savings')

  const examples: Record<ExampleType, Example> = {
    expense: {
      sentence: t('onboarding.examples.expenseSentence'),
      explain: t('onboarding.examples.expenseExplain'),
      left: { kind: 'account', name: bca, amount: t('onboarding.examples.out12000') },
      right: { kind: 'category', name: food, amount: t('onboarding.examples.amount12000') },
      payee: { name: shop, caption: t('onboarding.words.payee') },
    },
    income: {
      sentence: t('onboarding.examples.incomeSentence'),
      explain: t('onboarding.examples.incomeExplain'),
      left: { kind: 'account', name: bca, amount: t('onboarding.examples.in8000000') },
      right: { kind: 'category', name: gaji, amount: t('onboarding.examples.amount8000000') },
      payee: { name: employer, caption: t('onboarding.words.payee') },
    },
    transfer: {
      sentence: t('onboarding.examples.transferSentence'),
      explain: t('onboarding.examples.transferExplain'),
      left: { kind: 'account', name: bca, amount: t('onboarding.examples.out500000') },
      right: { kind: 'account', name: savings, amount: t('onboarding.examples.in500000') },
    },
  }

  const example = examples[type]
  const types: readonly { value: ExampleType; label: string }[] = [
    { value: 'expense', label: t('entry.composeForm.typeExpense') },
    { value: 'income', label: t('entry.composeForm.typeIncome') },
    { value: 'transfer', label: t('entry.composeForm.typeTransfer') },
  ]
  const words: readonly { key: 'account' | 'category' | 'payee' | 'entry'; Icon: LucideIcon }[] = [
    { key: 'account', Icon: Wallet },
    { key: 'category', Icon: Tag },
    { key: 'payee', Icon: Store },
    { key: 'entry', Icon: ReceiptText },
  ]

  return (
    <StepSpread
      visual={
        <div className="flex h-full flex-col justify-center gap-4">
          <Text as="p" tone="section" className="text-text-faint">
            {t('onboarding.basics.tryIt')}
          </Text>

          <fieldset className="border-border bg-surface/60 grid grid-cols-3 gap-1 rounded-md border p-1">
            <legend className="sr-only">{t('onboarding.basics.toggleLabel')}</legend>
            {types.map((option) => {
              const active = option.value === type

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setType(option.value)
                  }}
                  className={cn(
                    'focus-visible:ring-ui-focus-ring rounded-sm px-2 py-2 text-xs font-medium transition-colors focus-visible:ring-2 focus-visible:outline-none',
                    active
                      ? 'bg-primary-soft text-text'
                      : 'text-text-muted hover:text-text hover:bg-surface-raised/60',
                  )}
                >
                  {option.label}
                </button>
              )
            })}
          </fieldset>

          <Text as="p" tone="body" className="text-[0.9375rem] leading-relaxed">
            “{example.sentence}”
          </Text>

          <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] sm:items-center">
            <ExampleCard card={example.left} />
            <ArrowLeftRight
              className="text-text-faint mx-auto size-4 rotate-90 sm:rotate-0"
              aria-hidden="true"
              strokeWidth={1.75}
            />
            <ExampleCard card={example.right} />
          </div>

          <div className="flex min-h-7 flex-wrap items-center gap-2">
            {example.payee === undefined ? null : (
              <span className="border-border bg-surface/60 inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-xs">
                <Store className="text-text-muted size-3.5" aria-hidden="true" strokeWidth={1.75} />
                <span className="text-text font-medium">{example.payee.name}</span>
                <span className="text-text-faint">{example.payee.caption}</span>
              </span>
            )}
          </div>

          <Text as="p" tone="caption" className="text-text-muted">
            {example.explain}
          </Text>
        </div>
      }
    >
      <div className="space-y-5">
        <StepIntro title={t('onboarding.basics.title')}>
          {t('onboarding.basics.description')}
        </StepIntro>

        <dl className="space-y-3">
          {words.map(({ key, Icon }) => (
            <div key={key} className="flex items-start gap-3">
              <span className="border-border bg-surface-sunken text-accent mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border">
                <Icon className="size-4" aria-hidden="true" strokeWidth={1.75} />
              </span>
              <div className="min-w-0 space-y-0.5">
                <dt className="text-text text-sm font-medium">{t(`onboarding.words.${key}`)}</dt>
                <dd className="text-text-muted text-sm leading-relaxed">
                  {t(`onboarding.words.${key}Says`)}
                </dd>
              </div>
            </div>
          ))}
        </dl>

        <div className="border-accent/35 bg-accent/8 flex items-start gap-2.5 rounded-lg border p-3.5">
          <Sparkles
            className="text-accent mt-0.5 size-4 shrink-0"
            aria-hidden="true"
            strokeWidth={1.75}
          />
          <Text as="p" tone="caption" className="text-text-muted">
            {t('onboarding.basics.remember')}
          </Text>
        </div>
      </div>
    </StepSpread>
  )
}
