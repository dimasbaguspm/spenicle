import { api } from '../../shared/api/client'
import { unwrap } from '../../shared/api/unwrap'
import type { Settings, SnapToJSON, SnapToJSONPatch } from '../../shared/api/types'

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
