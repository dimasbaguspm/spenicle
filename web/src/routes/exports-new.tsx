import { Schema } from 'effect'
import { useNavigate } from '@tanstack/react-router'
import type { Resolver } from 'react-hook-form'

import type { ExportCreate } from '@/api/types'
import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form, SelectField } from '@/components/primitives/form'
import { useCreateExport } from '@/hooks/queries/use-exports'
import { exportBounds, exportWindows, type ExportWindow } from '@/modules'

const ExportForm = Schema.Struct({
  format: Schema.NonEmptyString,
  range: Schema.NonEmptyString,
})

type ExportFormValues = typeof ExportForm.Type

const resolver: Resolver<ExportFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(ExportForm)(values), errors: {} }
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : 'the form is not valid'

    return { values: {}, errors: { root: { type: 'validate', message } } }
  }
}

const formatOptions = [
  { label: 'JSON', value: 'json' },
  { label: 'CSV', value: 'csv' },
]

/** Stable crumbs: a new array on every render would re-render the trail for nothing. */
const crumbs = [
  { label: 'Manage', to: '/manage' },
  { label: 'Exports', to: '/manage/exports' },
  { label: 'New export' },
] as const

/** `All time` sends no bounds at all: an absent bound is what tells the job to cover everything. */
function exportBody(values: ExportFormValues): ExportCreate {
  return {
    format: values.format === 'csv' ? 'csv' : 'json',
    ...exportBounds(values.range as ExportWindow),
  }
}

/** Queueing a job, on its own page: the form is a decision, the list is the queue. */
export function NewExportPage() {
  const navigate = useNavigate()
  const create = useCreateExport()

  return (
    <div className="space-y-6">
      <PageHeader
        items={crumbs}
        title="A file to render"
        subtitle="The worker writes it and keeps it for a month."
      />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow="Job" />
          <Form<ExportFormValues>
            className="mt-4"
            defaultValues={{ format: 'json', range: 'all' }}
            resolver={resolver}
            submitLabel="Queue export"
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
                  label="Format"
                  options={formatOptions}
                />
                <SelectField<ExportFormValues>
                  name="range"
                  label="Range"
                  options={exportWindows.map((window) => ({
                    label: window.label,
                    value: window.value,
                  }))}
                />
              </>
            )}
          </Form>
          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {create.error.message}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
