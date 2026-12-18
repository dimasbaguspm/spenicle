import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'

import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { useSettings } from '../queries'
import { useAuth } from '@/app/providers'
import { SettingsFacts } from '../components/settings-facts'
import { useSettingsCopy } from '../copy'

/**
 * The instance itself, under one index, the way `/manage` indexes what you keep. What the ledger is
 * kept in is read-only here; everything you can change is one row away.
 */
export function SettingsPage() {
  const { t } = useTranslation()
  const copy = useSettingsCopy()
  const navigate = useNavigate()
  const { signOut } = useAuth()
  const settings = useSettings()

  const sections = [
    {
      to: '/settings/activity',
      label: t('settings.activity.crumb'),
      caption: t('settings.activity.subtitle'),
      count: '',
    },
    {
      to: '/settings/appearance',
      label: t('settings.appearance.crumb'),
      caption: t('settings.appearance.caption'),
      count: '',
    },
    {
      to: '/settings/language',
      label: t('settings.language.crumb'),
      caption: t('settings.language.caption'),
      count: '',
    },
    {
      to: '/settings/notifications',
      label: t('settings.notifications.crumb'),
      caption: t('settings.notifications.caption'),
      count: '',
    },
    {
      to: '/welcome',
      label: t('onboarding.replay'),
      caption: t('onboarding.replayCaption'),
      count: '',
    },
    {
      to: '/settings/password',
      label: t('settings.password.crumb'),
      caption: t('settings.password.caption'),
      count: '',
    },
  ] as const

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel className="divide-border divide-y">
        <SettingsFacts settings={settings.data} />
      </Panel>

      <Panel className="divide-border divide-y">
        {sections.map((section) => (
          <Link
            key={section.to}
            to={section.to}
            className="hover:bg-surface-raised/50 flex items-center gap-4 px-5 py-4 transition-colors sm:px-6"
          >
            <span className="min-w-0 flex-1 space-y-0.5">
              <Text as="span" tone="body" className="block">
                {section.label}
              </Text>
              <Text as="span" tone="caption" className="text-text-faint block">
                {section.caption}
              </Text>
            </span>
            <Text as="span" tone="figure" className="text-text-muted shrink-0 text-xs">
              {section.count}
            </Text>
            <ArrowRight className="text-text-faint size-4 shrink-0" aria-hidden="true" />
          </Link>
        ))}
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
          <div className="space-y-0.5">
            <Text as="p" tone="section">
              {t('shell.session')}
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              {t('shell.signOutBody')}
            </Text>
          </div>
          <Button
            tone="danger"
            size="sm"
            onClick={() => {
              void signOut().finally(() => {
                void navigate({ to: '/' })
              })
            }}
          >
            {t('shell.signOut')}
          </Button>
        </div>
      </Panel>
    </div>
  )
}
