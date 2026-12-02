import { X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

import { Button } from '@/components/primitives/button'
import { Text } from '@/components/primitives/text'

const pollMs = 60_000

/**
 * A page that is older than what is running. Two things cause it and both are fixed by one action:
 * the service worker has a newer build downloaded and waiting, or the server was restarted with a
 * new build while this tab was open. The first is invisible without a prompt (`autoUpdate` swaps the
 * worker but the mounted bundle keeps its old chunks); the second is invisible without asking
 * `/healthz`, which is public and answers the build.
 */
export function UpdatePrompt() {
  const { t } = useTranslation()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  const [serverMoved, setServerMoved] = useState(false)

  useEffect(() => {
    let booted = ''
    let live = true

    const check = async () => {
      try {
        const response = await fetch('/healthz', { cache: 'no-store' })

        if (!response.ok) {
          return
        }

        const body: unknown = await response.json().catch(() => null)
        const version = (body as { version?: unknown } | null)?.version

        if (typeof version !== 'string' || version === '') {
          return
        }

        if (booted === '') {
          booted = version
          return
        }

        if (live && version !== booted) {
          setServerMoved(true)
        }
      } catch {
        /* offline: the next poll asks again */
      }
    }

    void check()
    const timer = window.setInterval(() => {
      void check()
    }, pollMs)

    return () => {
      live = false
      window.clearInterval(timer)
    }
  }, [])

  if (!needRefresh && !serverMoved) {
    return null
  }

  const reload = () => {
    if (needRefresh) {
      void updateServiceWorker(true)

      return
    }

    window.location.reload()
  }

  return (
    <output className="border-border bg-surface fixed inset-x-4 bottom-24 z-40 mx-auto block max-w-md rounded-lg border p-4 shadow-lg lg:inset-x-auto lg:right-6 lg:bottom-6 lg:mx-0">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <Text as="p" tone="section">
            {needRefresh ? 'A new version is ready' : 'The server was updated'}
          </Text>
          <Text as="p" tone="caption" className="text-text-muted">
            {needRefresh
              ? 'This page is running an older build. Reload to pick up the new one.'
              : 'This tab is older than the build the server is running now. Reload to catch up.'}
          </Text>
        </div>
        <Button
          tone="ghost"
          size="sm"
          aria-label="Dismiss"
          onClick={() => {
            setNeedRefresh(false)
            setServerMoved(false)
          }}
        >
          <X className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
        </Button>
      </div>

      <div className="mt-3 flex justify-end">
        <Button size="sm" onClick={reload}>
          {t('common.reload')}
        </Button>
      </div>
    </output>
  )
}
