import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { cn } from '@/shared/lib/cn'
import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { isApiError } from '@/shared/api/error'
import { Gate } from '@/app/layouts'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useSignIn } from '../queries'
import { greetingKey, greetingPeriod } from '../model/greeting'
import { rememberedOwnerName } from '@/shared/lib/owner-name'
import { useApp, useAuth } from '@/app/providers'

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
  const [now, setNow] = useState(() => new Date())
  const [name] = useState(() => rememberedOwnerName())
  const googleError = useMemo(() => new URLSearchParams(window.location.search).get('google'), [])
  const period = greetingPeriod(now, bootstrap.timezone)

  useEffect(() => {
    const tick = () => {
      setNow(new Date())
    }
    const interval = window.setInterval(tick, 60_000)
    window.addEventListener('focus', tick)

    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', tick)
    }
  }, [])

  const signIn = useSignIn()

  const submit = (secret: string) => {
    signIn.mutate(secret, {
      onError: (error) => {
        // an instance that has not finished onboarding answers with its own code: the fix is the wizard
        if (isApiError(error) && error.code === 'setup_required') {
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
      title={t(greetingKey(period, name !== '') as never, { name })}
      description={t('auth.signIn.description')}
      aside={
        <Facts className="text-text-muted hidden max-w-xs grid-cols-2 gap-3 text-xs sm:grid">
          <Fact label={t('auth.signIn.currency')} value={bootstrap.base_currency} />
          <Fact label={t('auth.signIn.timezone')} value={bootstrap.timezone} />
        </Facts>
      }
    >
      {bootstrap.google_signin_enabled ? (
        <div className="space-y-4">
          <a
            href="/api/google/signin"
            className={cn(buttonStyles({ tone: 'quiet', size: 'lg', block: true }))}
          >
            <span className="font-sans font-semibold" aria-hidden="true">
              G
            </span>
            {t('auth.signIn.google')}
          </a>
          <div className="flex items-center gap-3">
            <span className="bg-border h-px flex-1" />
            <Text as="span" tone="caption" className="text-text-faint">
              {t('auth.signIn.orPassword')}
            </Text>
            <span className="bg-border h-px flex-1" />
          </div>
        </div>
      ) : null}

      {googleError === 'unlinked' || googleError === 'denied' || googleError === 'failed' ? (
        <Text as="p" tone="caption" className="text-danger mt-4" role="alert">
          {t(`auth.signIn.googleErrors.${googleError}` as never)}
        </Text>
      ) : null}

      <form
        className="mt-5 space-y-5"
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
