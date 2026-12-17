import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'
import { Upload } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/shared/ui/primitives/button'
import { control } from '@/shared/ui/primitives/control'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { useCreateImport } from '../queries'
import { useMeta } from '@/shared/hooks/use-meta'
import { cn } from '@/shared/lib/cn'
import { isMoneyKind } from '@/shared/lib/account'
import { useNewImportCopy } from '../copy'

/**
 * One file, one account, one key. The key is minted when the file is chosen, so retrying the same
 * upload resumes the same draft instead of writing a second one.
 */
export function NewImportPage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const copy = useNewImportCopy()
  const navigate = useNavigate()
  const meta = useMeta()
  const create = useCreateImport()

  const [file, setFile] = useState<File>()
  const [key, setKey] = useState('')
  const [accountRef, setAccountRef] = useState('')

  const accounts = (meta.data?.accounts ?? []).filter(
    (account) => isMoneyKind(account.kind) && !account.archived,
  )
  const options = [
    { label: t('import.create.unsortedOption'), value: '' },
    ...accounts.map((account) => ({ label: account.name, value: account.ref })),
  ]

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('import.create.eyebrow')} />

          <form
            className="mt-4 space-y-5"
            onSubmit={(event) => {
              event.preventDefault()

              if (file === undefined) {
                return
              }

              create.mutate(
                { file, idempotencyKey: key, ...(accountRef === '' ? {} : { accountRef }) },
                {
                  onSuccess: async (batch) => {
                    await navigate({ to: '/manage/imports/$ref', params: { ref: batch.ref } })
                  },
                },
              )
            }}
          >
            <Field label={t('import.create.file')}>
              <input
                type="file"
                accept="text/csv,.csv"
                className={cn(control(), 'file:text-text-muted py-2 file:mr-3 file:border-0')}
                onChange={(event) => {
                  const chosen = event.target.files?.[0]

                  setFile(chosen)
                  setKey(chosen === undefined ? '' : `statement-${Date.now().toString(36)}`)
                }}
              />
            </Field>

            <Field label={t('import.create.account')}>
              <SelectInput
                value={accountRef}
                options={options}
                placeholder={t('import.create.unsorted')}
                onChange={(next) => {
                  setAccountRef(next)
                }}
              />
            </Field>

            <div className="flex justify-end">
              <Button
                type="submit"
                leadingIcon={Upload}
                loading={create.isPending}
                disabled={file === undefined}
              >
                {create.isPending ? t('import.create.uploading') : t('import.create.upload')}
              </Button>
            </div>
          </form>

          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {optionalError(create.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
