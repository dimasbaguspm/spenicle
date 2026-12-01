import { useState } from 'react'
import { passwordCopy, passwordProblem } from '@/modules'

import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { useRotatePassword } from '@/hooks/queries/use-auth'

/**
 * Rotating the root credential. Minted tokens keep working, because a token is its own credential;
 * every session does not, because a password that opens the door also closes it. This device is
 * signed out with the rest, so the guard sends it back to the sign-in screen.
 */
export function PasswordPage() {
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')

  const rotate = useRotatePassword()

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

  return (
    <div className="space-y-6">
      <PageHeader {...passwordCopy} />

      <Panel>
        <form
          className="grid gap-4 p-5 sm:grid-cols-2 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
        >
          <Field label="Current password" error={rotate.error?.message}>
            <PasswordInput
              name="current-password"
              autoComplete="current-password"
              value={current}
              onChange={(event) => {
                setCurrent(event.target.value)
              }}
            />
          </Field>
          <Field label="New password">
            <PasswordInput
              name="new-password"
              autoComplete="new-password"
              value={next}
              onChange={(event) => {
                setNext(event.target.value)
              }}
            />
            {next === '' ? null : (
              <Text as="p" tone="caption" className="text-text-faint">
                {passwordProblem(next) ??
                  'Eight characters with upper and lower case, a digit and a symbol.'}
              </Text>
            )}
          </Field>
          <div className="space-y-2 sm:col-span-2">
            <Button
              type="submit"
              loading={rotate.isPending}
              disabled={passwordProblem(next) !== undefined}
            >
              {rotate.isPending ? 'Saving' : 'Rotate password'}
            </Button>
            {rotate.isSuccess ? (
              <Text as="p" tone="caption" className="text-success">
                Password replaced. Every token minted from the old one keeps working; this tab still
                uses the token it already holds.
              </Text>
            ) : null}
          </div>
        </form>
      </Panel>
    </div>
  )
}
