import { useTranslation } from 'react-i18next'

import { Field } from '@/components/primitives/field'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { usePasswordProblemText } from './problem'
import { passwordMin, passwordProblem } from './steps'

/** Who owns this ledger and what opens it: the printed password is replaced here. */
export function OwnerStep({
  name,
  password,
  confirm,
  onName,
  onPassword,
  onConfirm,
}: {
  name: string
  password: string
  confirm: string
  onName: (next: string) => void
  onPassword: (next: string) => void
  onConfirm: (next: string) => void
}) {
  const { t } = useTranslation()
  const problemText = usePasswordProblemText()
  const problem = password === '' ? undefined : passwordProblem(password)
  const problemError = problemText(problem)

  return (
    <section className="space-y-4">
      <Field label={t('setup.owner.name')}>
        <TextInput
          name="owner-name"
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          placeholder={t('setup.owner.namePlaceholder')}
          value={name}
          onChange={(event) => {
            onName(event.target.value)
          }}
        />
      </Field>
      <Field label={t('setup.owner.password')} error={problemError}>
        <PasswordInput
          name="new-password"
          value={password}
          autoComplete="new-password"
          placeholder={t('setup.owner.passwordPlaceholder', { min: passwordMin })}
          onChange={(event) => {
            onPassword(event.target.value)
          }}
        />
      </Field>
      <Field
        label={t('setup.owner.confirm')}
        error={confirm !== '' && confirm !== password ? t('setup.owner.differ') : undefined}
      >
        <PasswordInput
          name="confirm-password"
          value={confirm}
          autoComplete="new-password"
          placeholder={t('setup.owner.confirmPlaceholder')}
          onChange={(event) => {
            onConfirm(event.target.value)
          }}
        />
      </Field>
      <Text as="p" tone="caption" className="text-text-faint">
        {t('setup.owner.note')}
      </Text>
    </section>
  )
}
