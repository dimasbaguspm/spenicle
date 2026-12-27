import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type {
  Extraction,
  ExtractionPatch,
  Integrations,
  IntegrationsPatch,
  Settings,
  SnapToJSON,
  SnapToJSONPatch,
} from '../../shared/api/types'

export async function fetchSettings(): Promise<Settings> {
  return unwrap<Settings>(api.GET('/api/settings'))
}

export async function fetchSnapToJSON(): Promise<SnapToJSON> {
  return unwrap<SnapToJSON>(api.GET('/api/settings/snaptojson'))
}

export async function patchSnapToJSON(body: SnapToJSONPatch): Promise<SnapToJSON> {
  return unwrap<SnapToJSON>(api.PATCH('/api/settings/snaptojson', { body }))
}

export async function clearSnapToJSON(): Promise<SnapToJSON> {
  return unwrap<SnapToJSON>(api.DELETE('/api/settings/snaptojson'))
}

export async function fetchExtraction(): Promise<Extraction> {
  return unwrap<Extraction>(api.GET('/api/settings/extraction'))
}

export async function patchExtraction(body: ExtractionPatch): Promise<Extraction> {
  return unwrap<Extraction>(api.PATCH('/api/settings/extraction', { body }))
}

export async function clearExtraction(provider?: string): Promise<Extraction> {
  return unwrap<Extraction>(
    api.DELETE('/api/settings/extraction', {
      params: { query: provider === undefined ? {} : { provider } },
    }),
  )
}

export async function fetchIntegrations(): Promise<Integrations> {
  return unwrap<Integrations>(api.GET('/api/settings/integrations'))
}

export async function patchIntegrations(body: IntegrationsPatch): Promise<Integrations> {
  return unwrap<Integrations>(api.PATCH('/api/settings/integrations', { body }))
}

export async function deleteIntegrationProvider(provider?: string): Promise<Integrations> {
  return unwrap<Integrations>(
    api.DELETE('/api/settings/integrations', {
      params: { query: provider === undefined ? {} : { provider } },
    }),
  )
}
