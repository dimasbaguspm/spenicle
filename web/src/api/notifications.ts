import { api } from './client'
import { apiError } from './error'
import type { NotificationAction, Notifications, Paths, PushSubscriptionInfo } from './types'

export type NotificationPreferencePatch =
  Paths['/api/notifications/preferences']['patch']['requestBody']['content']['application/json']

export type PushSubscriptionRegister =
  Paths['/api/notifications/subscriptions']['post']['requestBody']['content']['application/json']

export async function fetchNotifications(): Promise<Notifications> {
  const { data, error, response } = await api.GET('/api/notifications')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as Notifications
}

export async function patchNotificationPreference(
  body: NotificationPreferencePatch,
): Promise<NotificationAction> {
  const { data, error, response } = await api.PATCH('/api/notifications/preferences', { body })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as NotificationAction
}

export async function registerPushSubscription(
  body: PushSubscriptionRegister,
): Promise<PushSubscriptionInfo> {
  const { data, error, response } = await api.POST('/api/notifications/subscriptions', { body })
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as PushSubscriptionInfo
}

export async function revokePushSubscription(ref: string): Promise<PushSubscriptionInfo> {
  const { data, error, response } = await api.POST(
    '/api/notifications/subscriptions/{ref}/revoke',
    { params: { path: { ref } } },
  )
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as PushSubscriptionInfo
}

export async function sendTestNotification(): Promise<{ queued: number }> {
  const { data, error, response } = await api.POST('/api/notifications/test')
  if (error !== undefined) {
    throw apiError(response.status, error)
  }

  return data as { queued: number }
}
