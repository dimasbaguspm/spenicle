import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  NotificationAction,
  Notifications,
  Paths,
  PushSubscriptionInfo,
} from '../../shared/api/types'

export type NotificationPreferencePatch =
  Paths['/api/notifications/preferences']['patch']['requestBody']['content']['application/json']

export type PushSubscriptionRegister =
  Paths['/api/notifications/subscriptions']['post']['requestBody']['content']['application/json']

export async function fetchNotifications(): Promise<Notifications> {
  return unwrap<Notifications>(api.GET('/api/notifications'))
}

export async function patchNotificationPreference(
  body: NotificationPreferencePatch,
): Promise<NotificationAction> {
  return unwrap<NotificationAction>(api.PATCH('/api/notifications/preferences', { body }))
}

export async function registerPushSubscription(
  body: PushSubscriptionRegister,
): Promise<PushSubscriptionInfo> {
  return unwrap<PushSubscriptionInfo>(api.POST('/api/notifications/subscriptions', { body }))
}

export async function revokePushSubscription(ref: string): Promise<PushSubscriptionInfo> {
  return unwrap<PushSubscriptionInfo>(
    api.POST('/api/notifications/subscriptions/{ref}/revoke', { params: { path: { ref } } }),
  )
}

export async function sendTestNotification(): Promise<{ queued: number }> {
  return unwrap<{ queued: number }>(api.POST('/api/notifications/test'))
}
