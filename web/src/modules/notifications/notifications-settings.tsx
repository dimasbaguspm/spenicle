import { Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { NotificationAction } from '@/api/types'
import { Alert, type AlertTone } from '@/components/primitives/alert'
import { Button } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { SwitchInput } from '@/components/primitives/switch-input'
import { Text } from '@/components/primitives/text'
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
): { label: string; body: string; tone: AlertTone } {
  if (support === 'insecure') {
    return {
      label: 'settings.notifications.status.insecure',
      body: 'settings.notifications.status.insecureBody',
      tone: 'warning',
    }
  }

  if (support === 'ios-install') {
    return {
      label: 'settings.notifications.status.iosInstall',
      body: 'settings.notifications.status.iosInstallBody',
      tone: 'warning',
    }
  }

  if (support === 'unsupported') {
    return {
      label: 'settings.notifications.status.unsupported',
      body: 'settings.notifications.status.unsupportedBody',
      tone: 'neutral',
    }
  }

  if (permission === 'denied') {
    return {
      label: 'settings.notifications.status.denied',
      body: 'settings.notifications.status.deniedBody',
      tone: 'warning',
    }
  }

  if (active) {
    return {
      label: 'settings.notifications.status.active',
      body: 'settings.notifications.status.activeBody',
      tone: 'success',
    }
  }

  if (permission === 'granted') {
    return {
      label: 'settings.notifications.status.off',
      body: 'settings.notifications.status.grantedBody',
      tone: 'info',
    }
  }

  return {
    label: 'settings.notifications.status.off',
    body: 'settings.notifications.status.offBody',
    tone: 'info',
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

  const action = canEnable ? (
    <Button
      className="w-full sm:w-auto"
      loading={busy === 'enable'}
      disabled={publicKey === undefined || loading || busy !== null}
      onClick={onEnable}
    >
      {t('settings.notifications.device.enable')}
    </Button>
  ) : active ? (
    <>
      <Button
        tone="quiet"
        className="w-full sm:w-auto"
        leadingIcon={Send}
        loading={busy === 'test'}
        disabled={busy !== null}
        onClick={onTest}
      >
        {t('settings.notifications.test.send')}
      </Button>
      <Button
        tone="ghost"
        className="w-full sm:w-auto"
        loading={busy === 'disable'}
        disabled={busy !== null}
        onClick={onDisable}
      >
        {t('settings.notifications.device.disable')}
      </Button>
    </>
  ) : undefined

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}

      <Alert
        tone={status.tone}
        title={t(status.label as never)}
        description={t(status.body as never)}
        action={action}
      />

      <div className="px-1">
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
              {actions.map((item) => (
                <div
                  key={item.kind}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <Text as="span" tone="body">
                    {t(`settings.notifications.actions.kinds.${item.kind}` as never, {
                      defaultValue: item.kind,
                    })}
                  </Text>
                  <SwitchInput
                    checked={item.enabled}
                    disabled={pendingKind === item.kind}
                    label={t(`settings.notifications.actions.kinds.${item.kind}` as never, {
                      defaultValue: item.kind,
                    })}
                    hideLabel
                    onCheckedChange={(enabled) => {
                      onToggle(item.kind, enabled)
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
