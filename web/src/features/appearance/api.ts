import { apiError } from '../../shared/api/error'
import { apiFetch } from '../../shared/api/fetch'

export type IconAsset = {
  hash: string
  content_type: string
  bytes: number
}

/** Upload one icon to the instance's local icon store; it stays on this server. */
export async function uploadIcon(file: File): Promise<IconAsset> {
  const form = new FormData()
  form.set('file', file)

  const response = await apiFetch('/api/icons', { method: 'POST', body: form })
  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw apiError(response.status, payload)
  }

  return payload as IconAsset
}

/** Ask the instance to fetch an image from a public http(s) URL and store it locally. */
export async function uploadIconFromUrl(url: string): Promise<IconAsset> {
  const form = new FormData()
  form.set('url', url)

  const response = await apiFetch('/api/icons', { method: 'POST', body: form })
  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw apiError(response.status, payload)
  }

  return payload as IconAsset
}
