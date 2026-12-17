import { render, screen } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'

import { i18n } from '@/i18n'

import { NotificationSettings } from './notifications-settings'

vi.mock('@/components/primitives/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

describe('NotificationSettings', () => {
  it('shows the soon panel instead of seeded actions and keeps the test disabled', () => {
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

    expect(screen.getByText(i18n.t('settings.notifications.actions.soonTitle'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('settings.notifications.actions.soonBadge'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('settings.notifications.actions.soonBody'))).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: i18n.t('settings.notifications.test.send') }),
    ).toBeDisabled()
  })
})
