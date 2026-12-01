import { Field } from '@/components/primitives/field'
import { PasswordInput } from '@/components/primitives/password-input'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'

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
  return (
    <section className="space-y-4">
      <Field label="What should this ledger be called?">
        <TextInput
          name="owner-name"
          autoComplete="name"
          autoCapitalize="words"
          enterKeyHint="next"
          placeholder="Your name"
          value={name}
          onChange={(event) => {
            onName(event.target.value)
          }}
        />
      </Field>
      <Field
        label="Your new password"
        error={password === '' ? undefined : passwordProblem(password)}
      >
        <PasswordInput
          name="new-password"
          value={password}
          autoComplete="new-password"
          placeholder={`${String(passwordMin)} characters or more`}
          onChange={(event) => {
            onPassword(event.target.value)
          }}
        />
      </Field>
      <Field
        label="Once more"
        error={confirm !== '' && confirm !== password ? 'The two passwords differ.' : undefined}
      >
        <PasswordInput
          name="confirm-password"
          value={confirm}
          autoComplete="new-password"
          placeholder="The same password again"
          onChange={(event) => {
            onConfirm(event.target.value)
          }}
        />
      </Field>
      <Text as="p" tone="caption" className="text-text-faint">
        This replaces the password the boot printed to the container log. Keep it here, in a
        password manager: there is no reset that does not also cost the sealed receipts.
      </Text>
    </section>
  )
}
