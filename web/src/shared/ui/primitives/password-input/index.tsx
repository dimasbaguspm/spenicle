import { PasswordInput as ArkPasswordInput } from '@ark-ui/react/password-input'
import { Eye, EyeOff } from 'lucide-react'
import type { ComponentPropsWithoutRef } from 'react'
import { useTranslation } from 'react-i18next'

import { control, type ControlSize } from '@/shared/ui/primitives/control'
import { cn } from '@/shared/lib/cn'

type PasswordInputProps = Omit<ComponentPropsWithoutRef<'input'>, 'type' | 'size'> & {
  size?: ControlSize
}

/**
 * Ark owns the visibility toggle, its aria and the `type` swap; the input itself stays a
 * native controlled `<input>`, so a form library can pass `value`, `onChange` and `ref`.
 */
export function PasswordInput({ size, className, ...rest }: PasswordInputProps) {
  const { t } = useTranslation()

  return (
    <ArkPasswordInput.Root className="w-full">
      <ArkPasswordInput.Control className="relative">
        <ArkPasswordInput.Input
          // a phone keyboard capitalises the first letter and corrects a password into nonsense:
          // both are turned off here so the credit is the one that was typed
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          className={cn(control({ size }), 'pr-12', className)}
          {...rest}
        />
        <ArkPasswordInput.VisibilityTrigger
          aria-label={t('common.showPassword')}
          className="text-text-muted hover:text-accent absolute inset-y-0 right-2 my-auto flex items-center"
        >
          <ArkPasswordInput.Indicator
            fallback={<Eye className="size-4" aria-hidden="true" strokeWidth={1.75} />}
          >
            <EyeOff className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </ArkPasswordInput.Indicator>
        </ArkPasswordInput.VisibilityTrigger>
      </ArkPasswordInput.Control>
    </ArkPasswordInput.Root>
  )
}
