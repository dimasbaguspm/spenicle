import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Account } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { ReconcileBox } from '@/shared/ui/primitives/reconcile-box'

/**
 * The floating batch bar: how many rows are ticked, the two decisions a selection exists for —
 * reconcile/unreconcile, or move every selected row to one category — riding above the list.
 */
export function ReconcileToolbar({
  count,
  allSelected,
  onToggleAll,
  onAsk,
  categories,
  onReclassify,
  reclassifying = false,
}: {
  count: number
  allSelected: boolean
  onToggleAll: () => void
  /** `true` reconciles the selection, `false` puts it back in the queue */
  onAsk: (target: boolean) => void
  categories?: readonly Account[] | undefined
  onReclassify?: ((categoryRef: string) => void) | undefined
  reclassifying?: boolean | undefined
}) {
  const { t } = useTranslation()
  const [categoryRef, setCategoryRef] = useState('')
  const options = (categories ?? [])
    .filter((account) => !account.archived && account.name !== 'Unsorted')
    .map((account) => ({ label: account.name, value: account.ref }))

  return (
    <div className="border-border-strong bg-surface-raised flex flex-wrap items-center gap-2 rounded-full border px-3 py-1.5 shadow-xl">
      <span className="sm:hidden">
        <ReconcileBox
          reconciled={allSelected}
          label={allSelected ? t('entry.register.untickAll') : t('entry.register.tickAll')}
          onToggle={onToggleAll}
        />
      </span>
      <Text as="p" tone="caption" className="text-text-muted px-1">
        {t('account.reconcile.selected', { count })}
      </Text>
      <Button
        tone="quiet"
        size="sm"
        onClick={() => {
          onAsk(true)
        }}
      >
        {t('account.reconcile.reconcile')}
      </Button>
      <Button
        tone="quiet"
        size="sm"
        onClick={() => {
          onAsk(false)
        }}
      >
        {t('account.reconcile.unreconcile')}
      </Button>
      {onReclassify === undefined ? null : (
        <div className="flex items-center gap-1.5">
          <div className="w-40">
            <SelectInput
              value={categoryRef}
              options={options}
              placeholder={t('account.reclassify.placeholder')}
              title={t('account.reclassify.placeholder')}
              aria-label={t('account.reclassify.placeholder')}
              onChange={setCategoryRef}
            />
          </div>
          <Button
            tone="quiet"
            size="sm"
            disabled={categoryRef === '' || reclassifying}
            loading={reclassifying}
            onClick={() => {
              if (categoryRef !== '') {
                onReclassify(categoryRef)
              }
            }}
          >
            {t('account.reclassify.action')}
          </Button>
        </div>
      )}
    </div>
  )
}
