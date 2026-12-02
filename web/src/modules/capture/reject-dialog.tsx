import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { Field } from '@/components/primitives/field'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'

/**
 * Rejecting is the one way out that writes nothing: the file and the words stay, and the reason
 * rides on the event rather than on the row. It cannot be undone, so the copy says so.
 */
export function RejectDialog({
  pending,
  error,
  onReject,
}: {
  pending: boolean
  error: string | undefined
  /** called with the reason, which may be empty: the API stores it on the event, not the batch */
  onReject: (reason: string) => void
}) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title={t('capture.reject.title')}
      description={t('capture.reject.description')}
      trigger={
        <Button tone="quiet" size="sm" type="button">
          {t('capture.reject.trigger')}
        </Button>
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={() => setOpen(false)}>
            {t('capture.reject.keep')}
          </Button>
          <Button
            tone="danger"
            loading={pending}
            onClick={() => {
              onReject(reason.trim())
            }}
          >
            {t('capture.reject.submit')}
          </Button>
        </div>
      }
    >
      <Field label={t('capture.reject.reason')}>
        <TextInput
          value={reason}
          placeholder={t('capture.reject.reasonPlaceholder')}
          autoComplete="off"
          onChange={(event) => {
            setReason(event.target.value)
          }}
        />
      </Field>

      {error === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {error}
        </Text>
      )}
    </Dialog>
  )
}
