import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

export function FilterChip({ label, onRemove }: { label: string; onRemove: () => void }) {
  const { t } = useTranslation()

  return (
    <span className="border-border text-text-muted inline-flex max-w-full items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs">
      <span className="truncate">{label}</span>
      <button
        type="button"
        aria-label={t('message.clearFilter')}
        className="text-text-faint hover:text-text shrink-0"
        onClick={onRemove}
      >
        <X className="size-3" aria-hidden="true" strokeWidth={2} />
      </button>
    </span>
  )
}
