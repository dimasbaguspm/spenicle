import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { queryClient } from '@/shared/api/query'
import { adoptGoogleReturn } from '@/shared/lib/session'
import {
  AppProvider,
  AtmosphereProvider,
  AuthProvider,
  BalanceVisibilityProvider,
  CrashGuard,
  FontProvider,
  LocaleProvider,
  PaletteProvider,
  StatusProvider,
} from '@/app/providers'
import { router } from '@/app/router'

import './styles/index.css'

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', (event: MessageEvent) => {
    const data: unknown = event.data

    if (typeof data !== 'object' || data === null || !('type' in data)) {
      return
    }

    const message = data as { type?: unknown; url?: unknown }

    if (message.type !== 'SPENICLE_NAVIGATE' || typeof message.url !== 'string') {
      return
    }

    event.ports[0]?.postMessage('ok')
    void router.navigate({ to: message.url as never })
  })
}

const container = document.getElementById('root')
if (container === null) {
  throw new Error('index.html is missing #root')
}

adoptGoogleReturn()

createRoot(container).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      {/* the language is above everything, so the claim wizard at /setup is translated before any
          credential exists and before the instance has answered */}
      <LocaleProvider>
        <PaletteProvider>
          <AtmosphereProvider>
            <FontProvider>
              <BalanceVisibilityProvider>
                {/* a screen that throws lands on a page that names what happened and offers the way out,
                rather than on an empty document with the same broken screen waiting for a reload */}
                <CrashGuard>
                  {/* every write answers back through here: the line a screen that stays put needs */}
                  <StatusProvider>
                    {/* bootstrap is the gate: nothing below it renders before the instance answered */}
                    <AppProvider>
                      <AuthProvider>
                        <RouterProvider router={router} />
                      </AuthProvider>
                    </AppProvider>
                  </StatusProvider>
                </CrashGuard>
              </BalanceVisibilityProvider>
            </FontProvider>
          </AtmosphereProvider>
        </PaletteProvider>
      </LocaleProvider>
    </QueryClientProvider>
  </StrictMode>,
)
