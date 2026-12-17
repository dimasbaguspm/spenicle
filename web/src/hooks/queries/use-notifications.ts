import { useMutation, useQuery } from '@tanstack/react-query'

import {
  fetchNotifications,
  patchNotificationPreference,
  registerPushSubscription,
  revokePushSubscription,
  sendTestNotification,
  type NotificationPreferencePatch,
  type PushSubscriptionRegister,
} from '@/api/notifications'
import { queryClient } from '@/api/query'
import type { Notifications } from '@/api/types'

export function useNotifications() {
  return useQuery({ queryKey: ['notifications'], queryFn: fetchNotifications })
}

export function usePatchNotificationPreference() {
  return useMutation({
    mutationFn: (body: NotificationPreferencePatch) => patchNotificationPreference(body),
    onMutate: (body) => {
      const previous = queryClient.getQueryData<Notifications>(['notifications'])
      queryClient.setQueryData<Notifications>(['notifications'], (old) =>
        old === undefined
          ? old
          : {
              ...old,
              actions: old.actions.map((action) =>
                action.kind === body.kind ? { ...action, enabled: body.enabled } : action,
              ),
            },
      )

      return previous
    },
    onError: (_error, _body, previous) => {
      if (previous !== undefined) {
        queryClient.setQueryData(['notifications'], previous)
      }
    },
    onSuccess: (saved) => {
      queryClient.setQueryData<Notifications>(['notifications'], (old) =>
        old === undefined
          ? old
          : {
              ...old,
              actions: old.actions.map((action) =>
                action.kind === saved.kind ? { ...action, enabled: saved.enabled } : action,
              ),
            },
      )
    },
  })
}

export function useRegisterPushSubscription() {
  return useMutation({
    mutationFn: (body: PushSubscriptionRegister) => registerPushSubscription(body),
  })
}

export function useRevokePushSubscription() {
  return useMutation({
    mutationFn: (ref: string) => revokePushSubscription(ref),
  })
}

export function useSendTestNotification() {
  return useMutation({ mutationFn: () => sendTestNotification() })
}
