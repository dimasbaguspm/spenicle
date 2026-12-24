import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { i18n } from '@/shared/i18n'
import type { Extraction, ExtractionProviderInfo } from '@/shared/api/types'

import { ReadingPage } from './reading'

type MockQuery = {
  data: Extraction | undefined
  isPending: boolean
  error: unknown
}

const state = vi.hoisted(() => ({
  config: {
    data: undefined as Extraction | undefined,
    isPending: false,
    error: null,
  } as MockQuery,
  save: vi.fn<(body: unknown, options?: unknown) => void>(),
  clear: vi.fn<(provider: unknown, options?: unknown) => void>(),
}))

vi.mock('../queries', () => ({
  useExtraction: () => state.config,
  useSaveExtraction: () => ({ mutate: state.save, isPending: false, error: null }),
  useClearExtraction: () => ({ mutate: state.clear, isPending: false, error: null }),
}))

vi.mock('@/shared/ui/primitives/page-header', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}))

const snaptojson: ExtractionProviderInfo = {
  id: 'snaptojson',
  label: 'SnapToJSON',
  kind: 'snaptojson',
  models: [],
  media: ['image', 'text'],
  saved: false,
  active: false,
}
const openai: ExtractionProviderInfo = {
  id: 'openai',
  label: 'OpenAI',
  kind: 'openai_compatible',
  models: ['gpt-4o-mini', 'gpt-4o'],
  media: ['image', 'text'],
  saved: false,
  active: false,
}
const catalog: ExtractionProviderInfo[] = [snaptojson, openai]

function renderPage() {
  return render(
    <I18nextProvider i18n={i18n}>
      <ReadingPage />
    </I18nextProvider>,
  )
}

async function openProvider(label: string, saved: boolean) {
  fireEvent.click(
    screen.getByRole('button', {
      name: i18n.t(saved ? 'reading.editKeyFor' : 'reading.setupKeyFor', { provider: label }),
    }),
  )

  return within(await screen.findByRole('dialog'))
}

beforeEach(() => {
  state.config = { data: { providers: catalog }, isPending: false, error: null }
  state.save.mockClear()
  state.clear.mockClear()
})

const schemaID = '0123456789abcdef0123456789abcdef'

describe('ReadingPage', () => {
  it('opens the credentials dialog and sends the provider, key and schema id', async () => {
    renderPage()

    expect(screen.getByText(i18n.t('reading.statusOff'))).toBeInTheDocument()
    const dialog = await openProvider('SnapToJSON', false)

    const save = dialog.getByRole('button', { name: i18n.t('reading.saveNew') })
    expect(save).toBeDisabled()

    fireEvent.change(dialog.getByLabelText(i18n.t('reading.apiKey')), {
      target: { value: ' s2j_test_key ' },
    })
    expect(save).toBeDisabled()
    fireEvent.change(dialog.getByLabelText(i18n.t('reading.schemaID')), {
      target: { value: ` ${schemaID} ` },
    })
    expect(save).toBeEnabled()
    fireEvent.click(save)

    expect(state.save).toHaveBeenCalledWith(
      { provider: 'snaptojson', api_key: 's2j_test_key', schema_id: schemaID },
      expect.anything(),
    )
  })

  it('updates the schema id of a saved SnapToJSON provider', async () => {
    state.config.data = {
      active: 'snaptojson',
      providers: [{ ...snaptojson, saved: true, active: true, schema_id: schemaID }],
    }

    renderPage()

    const dialog = await openProvider('SnapToJSON', true)
    const field = dialog.getByLabelText(i18n.t('reading.schemaID'))
    expect(field).toHaveValue(schemaID)

    fireEvent.change(field, {
      target: { value: 'fedcba9876543210fedcba9876543210' },
    })
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('reading.saveChanges') }))

    expect(state.save).toHaveBeenCalledWith(
      { provider: 'snaptojson', schema_id: 'fedcba9876543210fedcba9876543210' },
      expect.anything(),
    )
  })

  it('picks a model suggestion for an OpenAI-compatible provider', async () => {
    renderPage()

    const dialog = await openProvider('OpenAI', false)
    expect(dialog.getByLabelText(i18n.t('reading.model'))).toHaveValue('gpt-4o-mini')

    fireEvent.change(dialog.getByLabelText(i18n.t('reading.apiKey')), {
      target: { value: 'sk-test' },
    })
    fireEvent.click(dialog.getByRole('button', { name: 'gpt-4o' }))
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('reading.saveNew') }))

    expect(state.save).toHaveBeenCalledWith(
      { provider: 'openai', api_key: 'sk-test', model: 'gpt-4o' },
      expect.anything(),
    )
  })

  it('turns on an already saved provider from its dialog without asking for its key', async () => {
    state.config.data = {
      active: 'openai',
      providers: [
        { ...snaptojson, saved: true, schema_id: schemaID },
        { ...openai, saved: true, active: true, model: 'gpt-4o-mini' },
      ],
    }

    renderPage()

    expect(screen.getByText(i18n.t('reading.statusOn'))).toBeInTheDocument()
    const dialog = await openProvider('SnapToJSON', true)
    fireEvent.click(dialog.getByRole('button', { name: i18n.t('reading.useProvider') }))

    expect(state.save).toHaveBeenCalledWith({ provider: 'snaptojson' }, expect.anything())
  })

  it('toggles a saved provider with the card switch', async () => {
    state.config.data = {
      active: 'openai',
      providers: [
        { ...snaptojson, saved: true, schema_id: schemaID },
        { ...openai, saved: true, active: true, model: 'gpt-4o-mini' },
      ],
    }

    renderPage()

    const toggle = screen.getByRole('checkbox', {
      name: i18n.t('reading.toggleProvider', { provider: 'OpenAI' }),
    })
    expect(toggle).toBeChecked()
    fireEvent.click(toggle)

    await waitFor(() => {
      expect(state.save).toHaveBeenCalledWith(
        { provider: 'openai', active: false },
        expect.anything(),
      )
    })
  })

  it('removes a saved provider key through the dialog confirmation', async () => {
    state.config.data = {
      active: 'openai',
      providers: [snaptojson, { ...openai, saved: true, active: true, model: 'gpt-4o-mini' }],
    }

    renderPage()
    const dialog = await openProvider('OpenAI', true)

    fireEvent.click(dialog.getByRole('button', { name: i18n.t('reading.remove') }))
    fireEvent.click(await dialog.findByRole('button', { name: i18n.t('reading.removeConfirm') }))

    await waitFor(() => {
      expect(state.clear).toHaveBeenCalledWith('openai', expect.anything())
    })
  })
})
