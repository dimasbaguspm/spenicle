import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { Field } from '@/shared/ui/primitives/field'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'

const formID = 'database-password-confirm'

/**
 * One explicit password confirmation for a database change. The API checks the owner password
 * before any switch or create happens, so a typo leaves the active database and data untouched.
 */
export function DatabasePasswordDialog({
  open,
  description,
  submitLabel,
  pending,
  error,
  onOpenChange,
  onConfirm,
}: {
  open: boolean
  description: string
  submitLabel: string
  pending: boolean
  error: string | undefined
  onOpenChange: (open: boolean) => void
  onConfirm: (password: string) => void
}) {
  const { t } = useTranslation()
  const [password, setPassword] = useState('')

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          if (pending) {
            return
          }

          setPassword('')
        }

        onOpenChange(next)
      }}
      trigger={<span className="hidden" />}
      showClose={false}
      title={t('databases.confirm.title')}
      description={description}
      footer={
        <>
          <Button
            tone="quiet"
            size="sm"
            disabled={pending}
            onClick={() => {
              setPassword('')
              onOpenChange(false)
            }}
          >
            {t('databases.confirm.cancel')}
          </Button>
          <Button
            type="submit"
            form={formID}
            size="sm"
            loading={pending}
            disabled={password.trim() === ''}
          >
            {submitLabel}
          </Button>
        </>
      }
    >
      <form
        id={formID}
        onSubmit={(event) => {
          event.preventDefault()

          if (password.trim() !== '') {
            onConfirm(password)
          }
        }}
      >
        <Field label={t('databases.confirm.password')}>
          <PasswordInput
            name="database-password"
            autoComplete="current-password"
            value={password}
            placeholder={t('databases.confirm.passwordPlaceholder')}
            onChange={(event) => {
              setPassword(event.target.value)
            }}
          />
        </Field>
        {error === undefined ? null : (
          <Text as="p" tone="caption" className="text-danger mt-3" role="alert">
            {error}
          </Text>
        )}
      </form>
    </Dialog>
  )
}
