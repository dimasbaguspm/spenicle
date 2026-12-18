import {
  BookOpen,
  ChartLine,
  ClipboardCheck,
  Inbox,
  Layers,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'

import { StepIntro, StepSpread } from './step-spread'

type MapGroup = {
  key: string
  Icon: LucideIcon
  title: string
  rows: readonly string[]
}

type LoopKey = 'capture' | 'review' | 'ledger' | 'insight'

/** Step 3: the complete map, grouped by the job a person is doing instead of by database table. */
export function WorldStep() {
  const { t } = useTranslation()

  const loop: readonly { key: LoopKey; Icon: LucideIcon }[] = [
    { key: 'capture', Icon: Inbox },
    { key: 'review', Icon: ClipboardCheck },
    { key: 'ledger', Icon: BookOpen },
    { key: 'insight', Icon: ChartLine },
  ]
  const groups: readonly MapGroup[] = [
    {
      key: 'add',
      Icon: Inbox,
      title: t('onboarding.world.groups.add'),
      rows: [
        t('onboarding.world.items.newEntry'),
        t('onboarding.world.items.queue'),
        t('onboarding.world.items.mail'),
        t('onboarding.world.items.imports'),
      ],
    },
    {
      key: 'keep',
      Icon: BookOpen,
      title: t('onboarding.world.groups.keep'),
      rows: [
        t('onboarding.world.items.entries'),
        t('onboarding.world.items.edit'),
        t('onboarding.world.items.reconcile'),
        t('onboarding.world.items.exports'),
      ],
    },
    {
      key: 'shape',
      Icon: Layers,
      title: t('onboarding.world.groups.shape'),
      rows: [
        t('onboarding.world.items.accounts'),
        t('onboarding.world.items.categories'),
        t('onboarding.world.items.payees'),
        t('onboarding.world.items.recurring'),
        t('onboarding.world.items.rules'),
        t('onboarding.world.items.rates'),
      ],
    },
    {
      key: 'know',
      Icon: ChartLine,
      title: t('onboarding.world.groups.know'),
      rows: [
        t('onboarding.world.items.dashboard'),
        t('onboarding.world.items.analytics'),
        t('onboarding.world.items.notifications'),
        t('onboarding.world.items.appearance'),
        t('onboarding.world.items.devices'),
        t('onboarding.world.items.activity'),
      ],
    },
  ]

  return (
    <StepSpread
      visual={
        <div className="flex h-full flex-col justify-center gap-4">
          <Text as="p" tone="section" className="text-text-faint">
            {t('onboarding.world.loopLabel')}
          </Text>
          <ol className="space-y-2">
            {loop.map(({ key, Icon }, position) => (
              <li
                key={key}
                className="border-border bg-surface/70 flex items-center gap-3 rounded-lg border p-3"
              >
                <span className="border-border bg-surface-sunken text-accent flex size-8 shrink-0 items-center justify-center rounded-md border">
                  <Icon className="size-4" aria-hidden="true" strokeWidth={1.75} />
                </span>
                <span className="min-w-0 flex-1 space-y-0.5">
                  <Text as="p" tone="body" className="font-medium">
                    {t(`onboarding.world.loop.${key}`)}
                  </Text>
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t(`onboarding.world.loop.${key}Hint`)}
                  </Text>
                </span>
                <Text
                  as="span"
                  tone="caption"
                  className="text-text-faint font-mono text-[0.625rem]"
                >
                  0{position + 1}
                </Text>
              </li>
            ))}
          </ol>
          <div className="border-border bg-surface/50 flex items-start gap-2.5 rounded-lg border p-3.5">
            <ShieldCheck
              className="text-accent mt-0.5 size-4 shrink-0"
              aria-hidden="true"
              strokeWidth={1.75}
            />
            <Text as="p" tone="caption" className="text-text-muted">
              {t('onboarding.world.private')}
            </Text>
          </div>
        </div>
      }
    >
      <div className="space-y-5">
        <StepIntro title={t('onboarding.world.title')}>
          {t('onboarding.world.description')}
        </StepIntro>

        <div className="grid gap-2.5 sm:grid-cols-2">
          {groups.map(({ key, Icon, title, rows }) => (
            <section
              key={key}
              className="border-border bg-surface-sunken/25 space-y-2.5 rounded-lg border p-3.5"
            >
              <div className="flex items-center gap-2">
                <Icon
                  className="text-accent size-4 shrink-0"
                  aria-hidden="true"
                  strokeWidth={1.75}
                />
                <Text as="h3" tone="body" className="font-medium">
                  {title}
                </Text>
              </div>
              <ul className="space-y-1.5">
                {rows.map((row) => (
                  <li key={row} className="text-text-muted flex gap-2 text-xs leading-snug">
                    <span
                      className="bg-accent mt-1.5 size-1 shrink-0 rounded-full"
                      aria-hidden="true"
                    />
                    <span>{row}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </StepSpread>
  )
}
