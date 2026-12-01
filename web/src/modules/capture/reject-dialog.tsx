import { useState } from 'react'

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
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')

  return (
    <Dialog
      open={open}
      onOpenChange={setOpen}
      title="Reject this capture?"
      description="Rejecting keeps the file and the words, and writes nothing to the ledger. It cannot be undone; a new capture starts over."
      trigger={
        <Button tone="quiet" size="sm" type="button">
          Reject
        </Button>
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button tone="quiet" onClick={() => setOpen(false)}>
            Keep it
          </Button>
          <Button
            tone="danger"
            loading={pending}
            onClick={() => {
              onReject(reason.trim())
            }}
          >
            Reject capture
          </Button>
        </div>
      }
    >
      <Field label="Reason">
        <TextInput
          value={reason}
          placeholder="not a receipt, already logged"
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
