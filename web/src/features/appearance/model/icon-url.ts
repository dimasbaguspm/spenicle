import { useCallback, useState } from 'react'
import type { Dispatch, SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'

import { uploadIconFromUrl } from '../api'
import type { AppearanceValue } from './appearance'

const maxIconUrlLength = 2048

/** A full http(s) URL, with a host and no credentials, before any request leaves the browser. */
export function validIconUrl(raw: string): boolean {
  const trimmed = raw.trim()

  if (trimmed === '' || trimmed.length > maxIconUrlLength) {
    return false
  }

  try {
    const parsed = new URL(trimmed)

    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.host !== '' &&
      parsed.username === '' &&
      parsed.password === ''
    )
  } catch {
    return false
  }
}

type Fetched = { url: string; hash: string }

/** State for the URL tab: validate, ask the server to fetch/store, and keep the draft in sync. */
export function useAppearanceUrl(setDraft: Dispatch<SetStateAction<AppearanceValue>>) {
  const { t } = useTranslation()
  const [url, setUrlState] = useState('')
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [fetched, setFetched] = useState<Fetched>()

  const setUrl = useCallback(
    (next: string) => {
      setUrlState(next)
      setError(undefined)
      setFetched((current) => (current?.url === next.trim() ? current : undefined))
      setDraft((current) => (current.iconHash === '' ? current : { ...current, iconHash: '' }))
    },
    [setDraft],
  )

  const fetch = useCallback(async (): Promise<string | undefined> => {
    const trimmed = url.trim()

    if (!validIconUrl(trimmed)) {
      setError(t('appearance.urlInvalid'))

      return
    }

    if (fetched?.url === trimmed) {
      return fetched.hash
    }

    setBusy(true)
    setError(undefined)

    try {
      const asset = await uploadIconFromUrl(trimmed)
      setFetched({ url: trimmed, hash: asset.hash })
      setDraft((current) => ({ ...current, icon: '', iconHash: asset.hash }))

      return asset.hash
    } catch {
      setError(t('appearance.urlFailed'))

      return
    } finally {
      setBusy(false)
    }
  }, [fetched, setDraft, t, url])

  const reset = useCallback(() => {
    setUrlState('')
    setError(undefined)
    setBusy(false)
    setFetched(undefined)
  }, [])

  return {
    url,
    error,
    busy,
    fetched: fetched !== undefined,
    setUrl,
    fetch,
    reset,
  }
}
