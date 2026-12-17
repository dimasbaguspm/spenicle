import { useTranslation } from 'react-i18next'

import { Field } from '@/shared/ui/primitives/field'
import { PasswordInput } from '@/shared/ui/primitives/password-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { usePasswordProblemText } from '../model/problem'
import { passwordMin, passwordProblem } from '../model/steps'

/** Who owns this ledger and what opens it: the printed password is exchanged here, then replaced. */
export function OwnerStep({
  needsBoot,
  boot,
  bootError,
  name,
  password,
  confirm,
  onBoot,
  onName,
  onPassword,
  onConfirm,
}: {
  /** a fresh instance has no session yet: the boot log password is what opens the wizard */
  needsBoot: boolean
  boot: string
  bootError: string | undefined
  name: string
  password: string
  confirm: string
  onBoot: (next: string) => void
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
      {needsBoot ? (
        <>
          <Field label={t('setup.owner.boot')} error={bootError}>
            <PasswordInput
              name="boot-password"
              value={boot}
              autoComplete="current-password"
              enterKeyHint="next"
              placeholder={t('setup.owner.bootPlaceholder')}
              onChange={(event) => {
                onBoot(event.target.value)
              }}
            />
          </Field>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('setup.owner.bootNote')}
          </Text>
        </>
      ) : null}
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
