import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'

import { NotificationSettings } from './notifications-settings'

vi.mock('@/shared/ui/primitives/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

vi.mock('@/app/providers', () => ({
  usePalette: () => ({ palette: 'spenicle', setPalette: vi.fn<() => void>() }),
}))

describe('NotificationSettings', () => {
  it('keeps the off screen to a master switch and the action list', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <NotificationSettings
          support="supported"
          permission="granted"
          subscribed={false}
          publicKey="AQID"
          actions={[]}
          loading={false}
          busy={null}
          onEnable={vi.fn<() => void>()}
          onDisable={vi.fn<() => void>()}
          onTest={vi.fn<() => void>()}
          onToggle={vi.fn<(kind: string, enabled: boolean) => void>()}
        />
      </I18nextProvider>,
    )

    expect(screen.getByText(i18n.t('settings.notifications.actions.soonLine'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('settings.notifications.actions.soonBadge'))).toBeInTheDocument()
    expect(
      screen.getByRole('checkbox', { name: i18n.t('settings.notifications.device.title') }),
    ).toBeEnabled()
    expect(
      screen.queryByRole('button', { name: i18n.t('settings.notifications.test.send') }),
    ).toBeNull()
  })

  it('offers the test and off actions once the device is active', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <NotificationSettings
          support="supported"
          permission="granted"
          subscribed
          publicKey="AQID"
          actions={[]}
          loading={false}
          busy={null}
          onEnable={vi.fn<() => void>()}
          onDisable={vi.fn<() => void>()}
          onTest={vi.fn<() => void>()}
          onToggle={vi.fn<(kind: string, enabled: boolean) => void>()}
        />
      </I18nextProvider>,
    )

    expect(
      screen.getByRole('button', { name: i18n.t('settings.notifications.test.send') }),
    ).toBeEnabled()
    expect(
      screen.getByRole('checkbox', { name: i18n.t('settings.notifications.device.title') }),
    ).toBeChecked()
  })

  it('shows a switch for each registered action', () => {
    render(
      <I18nextProvider i18n={i18n}>
        <NotificationSettings
          support="supported"
          permission="default"
          subscribed={false}
          publicKey="AQID"
          actions={[
            { kind: 'capture_ready', enabled: false },
            { kind: 'entry_posted', enabled: true },
          ]}
          loading={false}
          busy={null}
          onEnable={vi.fn<() => void>()}
          onDisable={vi.fn<() => void>()}
          onTest={vi.fn<() => void>()}
          onToggle={vi.fn<(kind: string, enabled: boolean) => void>()}
        />
      </I18nextProvider>,
    )

    expect(
      screen.getAllByText(i18n.t('settings.notifications.actions.kinds.capture_ready')),
    ).toHaveLength(2)
    expect(
      screen.getAllByText(i18n.t('settings.notifications.actions.kinds.entry_posted')),
    ).toHaveLength(2)
    expect(
      screen.queryByText(i18n.t('settings.notifications.actions.soonLine')),
    ).not.toBeInTheDocument()
  })
})
