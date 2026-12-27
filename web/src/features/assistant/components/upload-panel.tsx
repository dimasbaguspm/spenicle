import { Link } from '@tanstack/react-router'
import { Upload } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'

export function UploadPanel({
  accounts,
  fileKey,
  file,
  accountRef,
  enabled,
  busy,
  uploading,
  onFile,
  onAccount,
  onUpload,
}: {
  accounts: { label: string; value: string }[]
  fileKey: number
  file: File | undefined
  accountRef: string
  enabled: boolean
  busy: boolean
  uploading: boolean
  onFile: (file: File | undefined) => void
  onAccount: (value: string) => void
  onUpload: () => void
}) {
  const { t } = useTranslation()

  return (
    <Panel>
      <PanelBody gap="3">
        <PanelHead eyebrow={t('assistant.uploadTitle')} />
        <Text as="p" tone="caption" className="text-text-faint">
          {t('assistant.uploadHint')}
        </Text>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('assistant.uploadFile')}>
            <input
              key={fileKey}
              type="file"
              accept="text/csv,.csv"
              className="text-text-muted file:text-text border-border bg-surface-sunken w-full rounded border px-3 py-2 text-sm file:mr-3 file:border-0"
              onChange={(event) => {
                onFile(event.target.files?.[0])
              }}
            />
          </Field>
          <Field label={t('assistant.uploadAccount')}>
            <SelectInput
              value={accountRef}
              options={accounts}
              placeholder={t('import.create.unsortedOption')}
              onChange={onAccount}
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link to="/manage/imports" className="text-accent text-sm underline underline-offset-2">
            {t('assistant.openImports')}
          </Link>
          <Button
            leadingIcon={Upload}
            loading={uploading}
            disabled={!enabled || file === undefined || busy}
            onClick={onUpload}
          >
            {t('assistant.uploadButton')}
          </Button>
        </div>
      </PanelBody>
    </Panel>
  )
}
