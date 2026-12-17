import { Bell, BellRing, Send } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { NotificationAction } from '@/api/types'
import { Button } from '@/components/primitives/button'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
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
      label: 'settings.notifications.status.granted',
      body: 'settings.notifications.status.grantedBody',
      tone: 'wait',
    }
  }

  return {
    label: 'settings.notifications.status.idle',
    body: 'settings.notifications.status.idleBody',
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
          <PanelHead
            eyebrow={t('settings.notifications.device.eyebrow')}
            title={t('settings.notifications.device.title')}
            action={
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 text-xs font-medium',
                  status.tone === 'ok'
                    ? 'text-primary'
                    : status.tone === 'wait'
                      ? 'text-accent'
                      : 'text-text-faint',
                )}
              >
                <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
                {t(status.label as never)}
              </span>
            }
          />

          <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
            {t(status.body as never)}
          </Text>

          <div className="flex flex-wrap items-center gap-2">
            {support === 'supported' && permission !== 'denied' && !active ? (
              <Button
                leadingIcon={Bell}
                loading={busy === 'enable'}
                disabled={publicKey === undefined || loading || busy !== null}
                onClick={onEnable}
              >
                {t('settings.notifications.device.enable')}
              </Button>
            ) : null}

            {active ? (
              <Button
                tone="quiet"
                leadingIcon={BellRing}
                loading={busy === 'disable'}
                disabled={busy !== null}
                onClick={onDisable}
              >
                {t('settings.notifications.device.disable')}
              </Button>
            ) : null}
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {t('settings.notifications.device.note')}
          </Text>
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody gap="4">
          <PanelHead
            eyebrow={t('settings.notifications.actions.eyebrow')}
            title={
              actions.length === 0
                ? t('settings.notifications.actions.soonTitle')
                : t('settings.notifications.actions.title')
            }
            action={
              <span className="border-border text-text-muted rounded-full border px-2.5 py-1 font-mono text-[0.625rem] tracking-[0.16em] uppercase">
                {actions.length === 0
                  ? t('settings.notifications.actions.soonBadge')
                  : t('settings.notifications.actions.badge')}
              </span>
            }
          />

          {actions.length === 0 ? (
            <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
              {t('settings.notifications.actions.soonBody')}
            </Text>
          ) : (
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
          )}
        </PanelBody>
      </Panel>

      <Panel>
        <PanelBody gap="4">
          <PanelHead
            eyebrow={t('settings.notifications.test.eyebrow')}
            title={t('settings.notifications.test.title')}
          />

          <Text as="p" tone="muted" className="max-w-prose leading-relaxed">
            {t('settings.notifications.test.body')}
          </Text>

          <div>
            <Button
              tone="quiet"
              leadingIcon={Send}
              loading={busy === 'test'}
              disabled={!active || busy !== null}
              onClick={onTest}
            >
              {t('settings.notifications.test.send')}
            </Button>
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {active
              ? t('settings.notifications.test.note')
              : t('settings.notifications.test.needsDevice')}
          </Text>
        </PanelBody>
      </Panel>
    </div>
  )
}
