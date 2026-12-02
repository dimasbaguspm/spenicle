import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { LogIn } from 'lucide-react'

import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { useApiError } from '@/hooks/use-api-error'
import { useRotatePassword } from '@/hooks/queries/use-auth'
import { passwordProblem, usePasswordCopy, usePasswordProblemText } from '@/modules'

/**
 * Rotating the root credential. Minted tokens keep working, because a token is its own credential;
 * every session does not, because a password that opens the door also closes it — this device's
 * included, which is why the success panel offers the way back to the sign-in screen instead of
 * pretending the tab is still signed in.
 */
export function PasswordPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = usePasswordCopy()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const navigate = useNavigate()

  const rotate = useRotatePassword()
  const problemText = usePasswordProblemText()
  const problem = passwordProblem(next)

  const submit = () => {
    rotate.mutate(
      { current, next },
      {
        onSuccess: () => {
          setCurrent('')
          setNext('')
        },
      },
    )
  }

  if (rotate.isSuccess) {
    return (
      <div className="space-y-6">
        <PageHeader {...copy} />

        <Panel>
          <div className="space-y-3 px-5 py-6 sm:px-6">
            <Text as="p" tone="section">
              Password replaced
            </Text>
            <Text as="p" tone="muted" className="max-w-prose text-sm">
              Every device was signed out, this one included. API tokens were left alone: a token is
              its own credential, so a script keeps working until you revoke it.
            </Text>
            <Button
              leadingIcon={LogIn}
              onClick={() => {
                void navigate({ to: '/' })
              }}
            >
              Sign in with the new password
            </Button>
          </div>
        </Panel>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <form
          className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <Field
            label={t('settings.password.current')}
            error={rotate.error === null ? undefined : apiError(rotate.error)}
          >
            <PasswordInput
              name="current-password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => {
                setCurrent(event.target.value)
              }}
            />
          </Field>
          <Field label={t('settings.password.next')}>
            <PasswordInput
              name="new-password"
              autoComplete="new-password"
              value={next}
              onChange={(event) => {
                setNext(event.target.value)
              }}
            />
            {next === '' ? null : (
              <Text
                as="p"
                tone="caption"
                className={problem === undefined ? 'text-text-faint' : 'text-danger'}
              >
                {problemText(problem) ?? t('setup.password.rule')}
              </Text>
            )}
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <Button
              type="submit"
              loading={rotate.isPending}
              disabled={current === '' || problem !== undefined}
            >
              {rotate.isPending ? t('settings.password.saving') : t('settings.password.submit')}
            </Button>
            <Text as="p" tone="caption" className="text-text-faint">
              {t('settings.password.note')}
            </Text>
          </div>
        </form>
      </Panel>
    </div>
  )
}
