import { useMutation } from '@tanstack/react-query'

import { signIn } from '@/api/auth'
import { changePassword } from '@/api/settings'
import { clearSession } from '@/lib/session'
import { queryClient } from '@/api/query'

/** Exchanging the instance password for a session cookie. The cookie is the result, not data. */
export function useSignIn() {
  return useMutation({ mutationFn: (password: string) => signIn(password) })
}

/** Rotating the root credential revokes every session, this device's included. */
export function useRotatePassword() {
  return useMutation({
    mutationFn: ({ current, next }: { current: string; next: string }) =>
      changePassword(current, next),
    onSuccess: async () => {
      clearSession()

      await queryClient.invalidateQueries({ queryKey: ['settings'] })
    },
  })
}
