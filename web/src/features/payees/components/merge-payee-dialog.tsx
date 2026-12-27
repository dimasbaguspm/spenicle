import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import type { Payee } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Dialog } from '@/shared/ui/primitives/dialog'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { SwitchInput } from '@/shared/ui/primitives/switch-input'
import { Text } from '@/shared/ui/primitives/text'
import { useMergePayees } from '../queries'

export function MergePayeeDialog({
  open,
  onOpenChange,
  payee,
  payees,
  onDone,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  payee: Payee
  payees: readonly Payee[]
  onDone: (toRef: string) => void
}) {
  const { t } = useTranslation()
  const [targetRef, setTargetRef] = useState('')
  const [relabel, setRelabel] = useState(false)
  const merge = useMergePayees()
  const options = payees
    .filter((row) => row.ref !== payee.ref && row.archived !== true)
    .map((row) => ({ label: row.name, value: row.ref }))

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      trigger={<span className="hidden" />}
      title={t('payee.merge.title')}
      description={t('payee.merge.body')}
      footer={
        <>
          <Button
            tone="quiet"
            size="sm"
            onClick={() => {
              onOpenChange(false)
            }}
          >
            {t('common.cancel')}
          </Button>
          <Button
            tone="primary"
            size="sm"
            disabled={targetRef === ''}
            loading={merge.isPending}
            onClick={() => {
              merge.mutate(
                { fromRef: payee.ref, toRef: targetRef, relabelEntries: relabel },
                { onSuccess: () => onDone(targetRef) },
              )
            }}
          >
            {t('payee.merge.submit')}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SelectInput
          value={targetRef}
          options={options}
          placeholder={t('payee.merge.placeholder')}
          title={t('payee.merge.placeholder')}
          aria-label={t('payee.merge.placeholder')}
          onChange={setTargetRef}
        />
        <SwitchInput
          checked={relabel}
          onCheckedChange={setRelabel}
          label={t('payee.merge.relabel')}
        />
        <Text as="p" tone="caption" className="text-text-muted">
          {t('payee.merge.keepName', { name: payee.name })}
        </Text>
      </div>
    </Dialog>
  )
}
