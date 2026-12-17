import { Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { NotificationAction } from '@/api/types'
import { Button } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody } from '@/components/primitives/panel'
import { SwitchInput } from '@/components/primitives/switch-input'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import type { PushSupport } from '@/lib/push'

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

function statusCopy(
  support: PushSupport,
  permission: NotificationPermission,
  active: boolean,
): { label: string; body: string; tone: 'ok' | 'wait' | 'off' } {
  if (support === 'insecure') {
    return {
      label: 'settings.notifications.status.insecure',
      body: 'settings.notifications.status.insecureBody',
      tone: 'off',
    }
  }

  if (support === 'ios-install') {
    return {
      label: 'settings.notifications.status.iosInstall',
      body: 'settings.notifications.status.iosInstallBody',
      tone: 'wait',
    }
  }

  if (support === 'unsupported') {
    return {
      label: 'settings.notifications.status.unsupported',
      body: 'settings.notifications.status.unsupportedBody',
      tone: 'off',
    }
  }

  if (permission === 'denied') {
    return {
      label: 'settings.notifications.status.denied',
      body: 'settings.notifications.status.deniedBody',
      tone: 'off',
    }
  }

  if (active) {
    return {
      label: 'settings.notifications.status.active',
      body: 'settings.notifications.status.activeBody',
      tone: 'ok',
    }
  }

  if (permission === 'granted') {
    return {
      label: 'settings.notifications.status.off',
      body: 'settings.notifications.status.grantedBody',
      tone: 'off',
    }
  }

  return {
    label: 'settings.notifications.status.off',
    body: 'settings.notifications.status.offBody',
    tone: 'off',
  }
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
  const status = statusCopy(support, permission, active)
  const canEnable = support === 'supported' && permission !== 'denied' && !active

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}

      <Panel>
        <PanelBody gap="4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={cn(
                  'mt-1.5 size-1.5 shrink-0 rounded-full',
                  status.tone === 'ok'
                    ? 'bg-primary'
                    : status.tone === 'wait'
                      ? 'bg-accent'
                      : 'bg-text-faint',
                )}
                aria-hidden="true"
              />
              <div className="space-y-1">
                <Text as="p" tone="body" className="font-medium">
                  {t(status.label as never)}
                </Text>
                <Text as="p" tone="muted" className="max-w-prose text-sm leading-relaxed">
                  {t(status.body as never)}
                </Text>
              </div>
            </div>

            {canEnable ? (
              <Button
                loading={busy === 'enable'}
                disabled={publicKey === undefined || loading || busy !== null}
                onClick={onEnable}
              >
                {t('settings.notifications.device.enable')}
              </Button>
            ) : null}

            {active ? (
              <Button
                tone="ghost"
                loading={busy === 'disable'}
                disabled={busy !== null}
                onClick={onDisable}
              >
                {t('settings.notifications.device.disable')}
              </Button>
            ) : null}
          </div>

          {active ? (
            <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t pt-4">
              <Text as="p" tone="caption" className="text-text-faint">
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

          <div className="border-border border-t pt-4">
            {actions.length === 0 ? (
              <div className="flex items-center justify-between gap-3">
                <Text as="p" tone="caption" className="text-text-faint">
                  {t('settings.notifications.actions.soonLine')}
                </Text>
                <span className="border-border text-text-muted rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.16em] uppercase">
                  {t('settings.notifications.actions.soonBadge')}
                </span>
              </div>
            ) : (
              <div className="space-y-3">
                <Text as="p" tone="section">
                  {t('settings.notifications.actions.title')}
                </Text>
                <div className="divide-border divide-y">
                  {actions.map((action) => (
                    <div
                      key={action.kind}
                      className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                    >
                      <Text as="span" tone="body">
                        {t(`settings.notifications.actions.kinds.${action.kind}` as never, {
                          defaultValue: action.kind,
                        })}
                      </Text>
                      <SwitchInput
                        checked={action.enabled}
                        disabled={pendingKind === action.kind}
                        label={t(`settings.notifications.actions.kinds.${action.kind}` as never, {
                          defaultValue: action.kind,
                        })}
                        hideLabel
                        onCheckedChange={(enabled) => {
                          onToggle(action.kind, enabled)
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}
