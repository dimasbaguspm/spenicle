import { useMutation } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'

import { api } from '@/api/client'
import { apiError, isApiError } from '@/api/error'
import { Gate } from '@/components/layouts'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { useApp, useAuth } from '@/providers'

/**
 * The password never leaves this form: it is exchanged for a session cookie the shell cannot read,
 * and one row per device means signing out here leaves the phone signed in.
 */
export function LoginPage() {
  const navigate = useNavigate()
  const { bootstrap } = useApp()
  const auth = useAuth()
  const [password, setPassword] = useState('')

  const signIn = useMutation({
    mutationFn: async (secret: string) => {
      const { data, error, response } = await api.POST('/api/auth/sign-in', {
        body: { password: secret },
      })

      if (error !== undefined) {
        throw apiError(response.status, error)
      }

      return data
    },
    onError: (error) => {
      // an instance claimed by an earlier build answers with its own code: the fix is the wizard
      if (
        isApiError(error) &&
        (error.code === 'password_change_required' || error.code === 'setup_required')
      ) {
        void navigate({ to: '/setup' })
      }
    },
    onSuccess: () => {
      auth.signIn()

      // an instance that has not finished onboarding has nothing to show yet
      void navigate({ to: bootstrap.setup_completed ? '/dashboard' : '/setup' })
    },
  })

  return (
    <Gate
      title="Sign in"
      description="One password opens this instance. It buys a session cookie this tab cannot read, and signing out ends it on this device only."
      aside={
        <dl className="text-text-muted grid max-w-xs grid-cols-2 gap-3 text-xs">
          <Fact label="Currency" value={bootstrap.base_currency} />
          <Fact label="Timezone" value={bootstrap.timezone} />
        </dl>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          signIn.mutate(password.trim())
        }}
      >
        <Field label="Instance password" error={signIn.error?.message}>
          <PasswordInput
            name="password"
            placeholder="Instance password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => {
              setPassword(event.target.value)
            }}
          />
        </Field>
        <Button
          type="submit"
          size="lg"
          block
          loading={signIn.isPending}
          trailingIcon={ArrowRight}
          disabled={password.trim() === ''}
        >
          {signIn.isPending ? 'Unlocking' : 'Unlock'}
        </Button>
      </form>

      <Text as="p" tone="caption" className="mt-5 block text-center">
        {bootstrap.setup_completed || !auth.isAuthenticated ? (
          'The ledger is local. Nothing leaves this container.'
        ) : (
          <>
            This ledger has not been opened yet.{' '}
            <Link
              to="/setup"
              className="text-text decoration-border hover:text-accent underline underline-offset-4"
            >
              Finish setting it up
            </Link>
          </>
        )}
      </Text>
    </Gate>
  )
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-text-faint text-[0.5625rem] tracking-[0.16em] uppercase">{label}</dt>
      <dd className="text-text font-mono text-xs">{value}</dd>
    </div>
  )
}
