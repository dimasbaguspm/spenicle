import { useTranslation } from 'react-i18next'

import type { MessageSearch } from '../model/message-filters'
import { FilterChip } from './filter-chip'

export function ActiveFilters({
  search,
  onApply,
  onClear,
}: {
  search: MessageSearch
  onApply: (patch: Partial<MessageSearch>) => void
  onClear: () => void
}) {
  const { t } = useTranslation()

  return (
    <div className="flex flex-wrap items-center gap-2">
      {search.from === undefined ? null : (
        <FilterChip
          label={t('message.chipFrom', { value: search.from })}
          onRemove={() => {
            onApply({ from: undefined })
          }}
        />
      )}
      {search.since === undefined ? null : (
        <FilterChip
          label={t('message.chipSince', { value: search.since })}
          onRemove={() => {
            onApply({ since: undefined })
          }}
        />
      )}
      {search.watch === undefined ? null : (
        <FilterChip
          label={t('message.filteredBy', { pattern: search.watch })}
          onRemove={() => {
            onApply({ watch: undefined })
          }}
        />
      )}
      <button
        type="button"
        className="text-text-faint hover:text-text text-xs underline-offset-4 transition-colors hover:underline"
        onClick={onClear}
      >
        {t('message.clearFilters')}
      </button>
    </div>
  )
}
