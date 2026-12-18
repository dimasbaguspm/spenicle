import { Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { NotificationAction } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { SwitchInput } from '@/shared/ui/primitives/switch-input'
import { Text } from '@/shared/ui/primitives/text'
import type { PushSupport } from '../model/push'
import { NotificationPreview } from './notification-preview'

export function useNotificationsCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('settings.crumb'), to: '/settings' },
      { label: t('settings.notifications.crumb') },
    ],
    title: t('settings.notifications.title'),
    subtitle: t('settings.notifications.subtitle'),
  }
}

function statusBody(
  support: PushSupport,
  permission: NotificationPermission,
  active: boolean,
): string {
  if (support === 'insecure') {
    return 'settings.notifications.status.insecureBody'
  }

  if (support === 'ios-install') {
    return 'settings.notifications.status.iosInstallBody'
  }

  if (support === 'unsupported') {
    return 'settings.notifications.status.unsupportedBody'
  }

  if (permission === 'denied') {
    return 'settings.notifications.status.deniedBody'
  }

  if (active) {
    return 'settings.notifications.status.activeBody'
  }

  if (permission === 'granted') {
    return 'settings.notifications.status.grantedBody'
  }

  return 'settings.notifications.status.offBody'
}

export type NotificationSettingsProps = {
  support: PushSupport
  permission: NotificationPermission
  subscribed: boolean
  publicKey?: string | undefined
  actions: readonly NotificationAction[]
  loading: boolean
  busy: 'enable' | 'disable' | 'test' | null
  error?: string | undefined
  pendingKind?: string | undefined
  onEnable: () => void
  onDisable: () => void
  onTest: () => void
  onToggle: (kind: string, enabled: boolean) => void
}

export function NotificationSettings({
  support,
  permission,
  subscribed,
  publicKey,
  actions,
  loading,
  busy,
  error,
  pendingKind,
  onEnable,
  onDisable,
  onTest,
  onToggle,
}: NotificationSettingsProps) {
  const { t } = useTranslation()
  const copy = useNotificationsCopy()
  const active = support === 'supported' && permission === 'granted' && subscribed
  const canEnable = support === 'supported' && permission !== 'denied' && !active
  const canToggle = canEnable || active

  const toggleDevice = (next: boolean) => {
    if (busy !== null) {
      return
    }

    if (next) {
      onEnable()
    } else {
      onDisable()
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}

      <Panel>
        <PanelBody>
          <div className="divide-border divide-y">
            <div className="flex items-center justify-between gap-4 pb-4">
              <div className="min-w-0 space-y-1">
                <Text as="p" tone="body" className="font-medium">
                  {t('settings.notifications.device.title')}
                </Text>
                <Text as="p" tone="caption" className="text-text-muted leading-relaxed">
                  {t(statusBody(support, permission, active) as never)}
                </Text>
              </div>
              <SwitchInput
                checked={active}
                disabled={!canToggle || publicKey === undefined || loading || busy !== null}
                label={t('settings.notifications.device.title')}
                hideLabel
                onCheckedChange={toggleDevice}
              />
            </div>

            <div className="py-4">
              <NotificationPreview />
            </div>

            {active ? (
              <div className="flex flex-wrap items-center justify-between gap-3 py-4">
                <Text as="p" tone="caption" className="text-text-muted">
                  {t('settings.notifications.test.hint')}
                </Text>
                <Button
                  tone="quiet"
                  size="sm"
                  leadingIcon={Send}
                  loading={busy === 'test'}
                  disabled={busy !== null}
                  onClick={onTest}
                >
                  {t('settings.notifications.test.send')}
                </Button>
              </div>
            ) : null}

            <div className="pt-4">
              {actions.length === 0 ? (
                <div className="flex items-center justify-between gap-3">
                  <Text as="p" tone="caption" className="text-text-faint">
                    {t('settings.notifications.actions.soonLine')}
                  </Text>
                  <span className="border-border text-text-muted shrink-0 rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.16em] uppercase">
                    {t('settings.notifications.actions.soonBadge')}
                  </span>
                </div>
              ) : (
                <div className="space-y-3">
                  <Text as="p" tone="section">
                    {t('settings.notifications.actions.title')}
                  </Text>
                  <div className="divide-border divide-y">
                    {actions.map((item) => {
                      const label = t(
                        `settings.notifications.actions.kinds.${item.kind}` as never,
                        {
                          defaultValue: item.kind,
                        },
                      )

                      return (
                        <div
                          key={item.kind}
                          className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                        >
                          <span className="min-w-0 space-y-0.5">
                            <Text as="span" tone="body" className="block">
                              {label}
                            </Text>
                            <Text as="span" tone="caption" className="text-text-muted block">
                              {t(
                                `settings.notifications.actions.descriptions.${item.kind}` as never,
                                { defaultValue: '' },
                              )}
                            </Text>
                          </span>
                          <SwitchInput
                            checked={item.enabled}
                            disabled={pendingKind === item.kind}
                            label={label}
                            hideLabel
                            onCheckedChange={(enabled) => {
                              onToggle(item.kind, enabled)
                            }}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}
