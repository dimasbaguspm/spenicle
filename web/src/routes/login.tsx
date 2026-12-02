import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { isApiError } from '@/api/error'
import { Gate } from '@/components/layouts'
import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PasswordInput } from '@/components/primitives/password-input'
import { Facts, Fact } from '@/components/primitives/facts'
import { Text } from '@/components/primitives/text'
import { useApiError } from '@/hooks/use-api-error'
import { useSignIn } from '@/hooks/queries/use-auth'
import { useApp, useAuth } from '@/providers'

/**
 * The password never leaves this form: it is exchanged for a session cookie the shell cannot read,
 * and one row per device means signing out here leaves the phone signed in.
 */
export function LoginPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const navigate = useNavigate()
  const { bootstrap } = useApp()
  const auth = useAuth()
  const [password, setPassword] = useState('')

  const signIn = useSignIn()

  const submit = (secret: string) => {
    signIn.mutate(secret, {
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
  }

  return (
    <Gate
      title={t('auth.signIn.title')}
      description={t('auth.signIn.description')}
      aside={
        <Facts className="text-text-muted hidden max-w-xs grid-cols-2 gap-3 text-xs sm:grid">
          <Fact label={t('auth.signIn.currency')} value={bootstrap.base_currency} />
          <Fact label={t('auth.signIn.timezone')} value={bootstrap.timezone} />
        </Facts>
      }
    >
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault()
          submit(password.trim())
        }}
      >
        <Field
          label={t('auth.signIn.password')}
          error={signIn.error === null ? undefined : apiError(signIn.error)}
        >
          <PasswordInput
            name="password"
            placeholder={t('auth.signIn.passwordPlaceholder')}
            autoComplete="current-password"
            enterKeyHint="go"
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
          {signIn.isPending ? t('auth.signIn.unlocking') : t('auth.signIn.unlock')}
        </Button>
      </form>

      <Text as="p" tone="caption" className="mt-5 block text-center">
        {bootstrap.setup_completed || !auth.isAuthenticated ? (
          t('auth.signIn.local')
        ) : (
          <>
            {t('auth.signIn.notOpened')}{' '}
            <Link
              to="/setup"
              className="text-text decoration-border hover:text-accent underline underline-offset-4"
            >
              {t('auth.signIn.finishSetup')}
            </Link>
          </>
        )}
      </Text>
    </Gate>
  )
}
