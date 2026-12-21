import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FieldPath, FieldValues } from 'react-hook-form'

import { useFormProvider } from '@/shared/ui/primitives/form/use-form-provider'
import { useDebounced } from '@/shared/ui/primitives/form/use-debounced'
import { SuggestField } from '@/shared/ui/primitives/form/suggest-field'
import type { SuggestInputLabels, SuggestOption } from '@/shared/ui/primitives/suggest-input'

import { useNoteSuggestions } from '../queries'

type NoteFieldProps<Schema extends FieldValues> = {
  name: FieldPath<Schema>
  label: string
  placeholder?: string | undefined
}

/**
 * The note field with a memory: earlier notes that contain what is typed are offered as options,
 * and anything typed is kept even when it matches none. The lookup settles after a pause, so a
 * sentence is one request rather than one per letter.
 */
export function NoteField<Schema extends FieldValues>({
  name,
  label,
  placeholder,
}: NoteFieldProps<Schema>) {
  const { t } = useTranslation()
  const form = useFormProvider<Schema>()
  const typed = form.watch(name)
  const text = typeof typed === 'string' ? typed : ''
  const [settled, setSettled] = useState(() => text.trim())
  useDebounced(text.trim(), setSettled, 250)

  const suggestions = useNoteSuggestions(settled)
  const needle = text.trim().toLowerCase()
  const options: SuggestOption[] = (suggestions.data ?? [])
    .filter((row) => needle === '' || row.note.toLowerCase().includes(needle))
    .map((row) => ({
      value: row.note,
      label: row.note,
      detail: t('entry.composeForm.noteUses', { count: row.uses }),
    }))

  const labels: SuggestInputLabels = {
    trigger: t('entry.composeForm.showNoteSuggestions'),
    loading: t('common.loading'),
    empty:
      suggestions.error === null
        ? t('entry.composeForm.noNoteMatches')
        : t('entry.composeForm.notesUnavailable'),
    results: (count) => t('entry.composeForm.noteResults', { count }),
  }

  return (
    <SuggestField<Schema>
      name={name}
      label={label}
      placeholder={placeholder}
      options={options}
      labels={labels}
      loading={suggestions.isPending || (suggestions.isFetching && options.length === 0)}
    />
  )
}
