import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import { useNavigate } from '@tanstack/react-router'
import { useTranslation } from 'react-i18next'
import type { Resolver } from 'react-hook-form'

import type { ExportCreate } from '@/shared/api/types'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form, SelectField } from '@/shared/ui/primitives/form'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useCreateExport } from '../queries'
import { exportBounds, exportWindows, type ExportWindow } from '../model/window'
import { useNewExportCopy } from '../copy'

const ExportForm = Schema.Struct({
  format: Schema.NonEmptyString,
  range: Schema.NonEmptyString,
})

type ExportFormValues = typeof ExportForm.Type

const resolver: Resolver<ExportFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(ExportForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

const formatOptions = [
  { label: 'JSON', value: 'json' },
  { label: 'CSV', value: 'csv' },
]

/** `All time` sends no bounds at all: an absent bound is what tells the job to cover everything. */
function exportBody(values: ExportFormValues): ExportCreate {
  return {
    format: values.format === 'csv' ? 'csv' : 'json',
    ...exportBounds(values.range as ExportWindow),
  }
}

/** Queueing a job, on its own page: the form is a decision, the list is the queue. */
export function NewExportPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const copy = useNewExportCopy()
  const navigate = useNavigate()
  const create = useCreateExport()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('export.create.eyebrow')} />
          <Form<ExportFormValues>
            className="mt-4"
            defaultValues={{ format: 'json', range: 'all' }}
            resolver={resolver}
            submitLabel={t('export.create.submit')}
            onCancel={() => void navigate({ to: '/manage/exports' })}
            onSubmit={(values) => {
              create.mutate(exportBody(values), {
                onSuccess: async (job) => {
                  await navigate({ to: '/manage/exports/$ref', params: { ref: job.ref } })
                },
              })
            }}
          >
            {() => (
              <>
                <SelectField<ExportFormValues>
                  name="format"
                  label={t('export.create.format')}
                  options={formatOptions}
                />
                <SelectField<ExportFormValues>
                  name="range"
                  label={t('export.create.range')}
                  options={exportWindows.map((window) => ({
                    label: t(window.key),
                    value: window.value,
                  }))}
                />
              </>
            )}
          </Form>
          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {apiError(create.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
