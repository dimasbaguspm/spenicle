import { cn } from '@/shared/lib/cn'

import { colorStyle, type ResolvedAppearance } from '../model/appearance'
import { iconByKey } from '../model/catalog'

const sizes = {
  xs: { box: 'size-6 rounded-md', glyph: 'size-3', img: 'size-4', initial: 'text-[0.5625rem]' },
  sm: { box: 'size-7 rounded-md', glyph: 'size-3.5', img: 'size-5', initial: 'text-[0.6875rem]' },
  md: { box: 'size-9 rounded-lg', glyph: 'size-4', img: 'size-7', initial: 'text-xs' },
  lg: { box: 'size-11 rounded-lg', glyph: 'size-5', img: 'size-9', initial: 'text-sm' },
} as const

/** The small visual identity shared by lists, headers and pickers. Decorative beside a name. */
export function AppearanceTile({
  value,
  name,
  size = 'md',
  iconSrc,
  className,
}: {
  value: ResolvedAppearance
  name: string
  size?: keyof typeof sizes | undefined
  /** a local object URL while a picked file is still being uploaded */
  iconSrc?: string | undefined
  className?: string | undefined
}) {
  const spec = sizes[size]
  const preset = value.iconHash === '' ? iconByKey.get(value.icon) : undefined
  const initial = name.trim().slice(0, 1).toUpperCase()
  const src = iconSrc ?? (value.iconHash === '' ? '' : `/api/icons/${value.iconHash}`)

  return (
    <span
      aria-hidden="true"
      style={colorStyle(value.color)}
      className={cn(
        'inline-flex shrink-0 items-center justify-center border font-semibold',
        spec.box,
        className,
      )}
    >
      {src !== '' ? (
        <img src={src} alt="" loading="lazy" className={cn('object-contain', spec.img)} />
      ) : preset === undefined ? (
        <span className={cn('font-mono leading-none uppercase', spec.initial)}>{initial}</span>
      ) : preset.src !== undefined ? (
        <img src={preset.src} alt="" loading="lazy" className={cn('object-contain', spec.img)} />
      ) : preset.Icon === undefined ? (
        <span className={cn('font-mono leading-none uppercase', spec.initial)}>{initial}</span>
      ) : (
        <preset.Icon className={spec.glyph} strokeWidth={1.75} aria-hidden="true" />
      )}
    </span>
  )
}
