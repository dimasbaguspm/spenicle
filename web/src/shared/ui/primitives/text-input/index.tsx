import { Field } from '@ark-ui/react/field'
import type { InputHTMLAttributes, Ref } from 'react'

import { control, type ControlSize } from '@/shared/ui/primitives/control'
import { cn } from '@/shared/lib/cn'

type TextInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'className' | 'size' | 'type'> & {
  size?: ControlSize
  className?: string
  ref?: Ref<HTMLInputElement> | undefined
}

/** Ark's `Field.Input`, so the id and aria from Ui Field land on the control itself. */
export function TextInput({ size, className, ref, ...rest }: TextInputProps) {
  return (
    <Field.Input ref={ref} type="text" className={cn(control({ size }), className)} {...rest} />
  )
}
