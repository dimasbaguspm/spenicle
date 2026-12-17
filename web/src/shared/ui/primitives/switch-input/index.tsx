import { Switch as ArkSwitch } from '@ark-ui/react/switch'

import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

type SwitchInputProps = {
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  label: string
  /** a row whose pattern already names the switch keeps the label for screen readers only */
  hideLabel?: boolean | undefined
  disabled?: boolean | undefined
}

/** Ark owns the checkbox semantics and the hidden input; the brass pill is ours. */
export function SwitchInput({
  checked,
  onCheckedChange,
  label,
  hideLabel = false,
  disabled = false,
}: SwitchInputProps) {
  return (
    <ArkSwitch.Root
      checked={checked}
      disabled={disabled}
      onCheckedChange={(details) => {
        onCheckedChange(details.checked)
      }}
      className="flex items-start gap-3 disabled:cursor-not-allowed disabled:opacity-50"
    >
      <ArkSwitch.Control className="bg-border data-[state=checked]:bg-primary mt-0.5 h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors">
        <ArkSwitch.Thumb className="bg-surface block size-4 rounded-full transition-transform data-[state=checked]:translate-x-4" />
      </ArkSwitch.Control>
      <span className={cn('space-y-0.5', hideLabel && 'sr-only')}>
        <ArkSwitch.Label asChild>
          <Text as="span" tone="body">
            {label}
          </Text>
        </ArkSwitch.Label>
      </span>
      <ArkSwitch.HiddenInput />
    </ArkSwitch.Root>
  )
}
