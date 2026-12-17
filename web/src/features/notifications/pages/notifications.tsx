import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { registerPushSubscription, revokePushSubscription, sendTestNotification } from '../api'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useNotifications, usePatchNotificationPreference } from '../queries'
import {
  currentPushSubscription,
  notificationPermission,
  pushSupport,
  readSubscriptionRef,
  rememberSubscriptionRef,
  subscribeWithKey,
  subscriptionMatchesKey,
  subscriptionPayload,
} from '../model/push'
import { reportStatus } from '@/shared/lib/status'
import { NotificationSettings } from '../components/notifications-settings'

export function NotificationsPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const support = pushSupport()
  const notifications = useNotifications()
  const patch = usePatchNotificationPreference()
  const publicKey = notifications.data?.vapid_public_key

  const [permission, setPermission] = useState<NotificationPermission>(() =>
    notificationPermission(),
  )
  const [subscribed, setSubscribed] = useState(false)
  const [busy, setBusy] = useState<'enable' | 'disable' | 'test' | null>(null)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    if (support !== 'supported' || publicKey === undefined) {
      return
    }

    let live = true

    const sync = async () => {
      const current = await currentPushSubscription()

      if (!live) {
        return
      }

      setPermission(notificationPermission())
      setSubscribed(current !== null)

      if (current !== null && notificationPermission() === 'granted') {
        if (await subscriptionMatchesKey(current, publicKey)) {
          try {
            const saved = await registerPushSubscription(subscriptionPayload(current))

            if (!live) {
              return
            }

            rememberSubscriptionRef(saved.ref)
          } catch (syncError) {
            if (live) {
              setError(syncError)
            }
          }
        }

        return
      }

      if (current === null) {
        const stale = readSubscriptionRef()

        if (stale !== null) {
          rememberSubscriptionRef(null)

          try {
            await revokePushSubscription(stale)
          } catch {
            /* a ref whose browser subscription is gone is already dead */
          }
        }
      }
    }

    void sync()

    return () => {
      live = false
    }
    // the mutations are stable between renders; this sync belongs to the key arriving
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- rerunning when a mutation settles would resubscribe
  }, [publicKey, support])

  useEffect(() => {
    if (support !== 'supported') {
      return
    }

    const refresh = () => {
      setPermission(notificationPermission())
      void (async () => {
        const current = await currentPushSubscription()
        setSubscribed(current !== null)
      })()
    }

    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)

    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [support])

  const enable = async () => {
    if (publicKey === undefined) {
      return
    }

    setBusy('enable')
    setError(null)

    try {
      const granted = await Notification.requestPermission()
      setPermission(granted)

      if (granted !== 'granted') {
        return
      }

      const subscription = await subscribeWithKey(publicKey)
      const saved = await registerPushSubscription(subscriptionPayload(subscription))
      rememberSubscriptionRef(saved.ref)
      setSubscribed(true)
      reportStatus({ tone: 'done', message: t('settings.notifications.enabledToast') })
    } catch (enableError) {
      setError(enableError)
    } finally {
      setBusy(null)
    }
  }

  const disable = async () => {
    setBusy('disable')
    setError(null)

    try {
      const stored = readSubscriptionRef()

      if (stored !== null) {
        await revokePushSubscription(stored)
        rememberSubscriptionRef(null)
      }

      const current = await currentPushSubscription()

      if (current !== null) {
        await current.unsubscribe()
      }

      setSubscribed(false)
      reportStatus({ tone: 'done', message: t('settings.notifications.disabledToast') })
    } catch (disableError) {
      setError(disableError)
    } finally {
      setBusy(null)
    }
  }

  const test = async () => {
    setBusy('test')
    setError(null)

    try {
      await sendTestNotification()
      reportStatus({ tone: 'done', message: t('settings.notifications.testQueued') })
    } catch (testError) {
      setError(testError)
    } finally {
      setBusy(null)
    }
  }

  const shownError = error ?? notifications.error ?? patch.error
  const pendingKind = patch.isPending ? patch.variables?.kind : undefined

  return (
    <NotificationSettings
      support={support}
      permission={permission}
      subscribed={subscribed}
      publicKey={publicKey}
      actions={notifications.data?.actions ?? []}
      loading={notifications.isPending}
      busy={busy}
      error={shownError === null ? undefined : apiError(shownError)}
      pendingKind={pendingKind}
      onEnable={() => {
        void enable()
      }}
      onDisable={() => {
        void disable()
      }}
      onTest={() => {
        void test()
      }}
      onToggle={(kind, enabled) => {
        patch.mutate({ kind, enabled })
      }}
    />
  )
}
