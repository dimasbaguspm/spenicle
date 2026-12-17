import { apiError } from '../../shared/api/error'

export type IconAsset = {
  hash: string
  content_type: string
  bytes: number
}

/** Upload one icon to the instance's local icon store; never a remote URL or third-party host. */
export async function uploadIcon(file: File): Promise<IconAsset> {
  const form = new FormData()
  form.set('file', file)

  const response = await fetch('/api/icons', { method: 'POST', body: form })
  const payload: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw apiError(response.status, payload)
  }

  return payload as IconAsset
}
