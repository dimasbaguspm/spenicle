import { createInstance } from 'i18next'
import { initReactI18next } from 'react-i18next'

import { storageKeys } from '@/shared/constant/storage'
import { en } from './locales/en'
import { id } from './locales/id'

/**
 * What a reader may ask for: one of the two catalogs, or the device's own preference.
 *
 * It is the same idea as `PaletteProvider` in `providers/palette-provider.tsx`, and deliberately so:
 * both are things this browser remembers and neither is the ledger's business.
 */
export type Language = 'en' | 'id'
export type LanguageChoice = Language | 'system'

export const languages = ['en', 'id'] as const

/** Two catalogs, in the bundle, so the first paint is translated without a round trip. */
export const resources = {
  en: { translation: en },
  id: { translation: id },
}

/** `id-ID`, `id`, `in` — every tag that means Indonesian, and nothing else. */
export function languageFromDevice(tag: string): Language {
  const lower = tag.toLowerCase()

  return lower.startsWith('id') || lower.startsWith('in') ? 'id' : 'en'
}

/**
 * What this browser asks for: a pinned language, or the device when nothing was pinned.
 *
 * A denied read is the same as no choice at all: storage can be refused by a private window, a
 * policy, or an environment with no origin, and none of those should stop the page from painting.
 */
export function preferredLanguage(): LanguageChoice {
  try {
    const stored = window.localStorage.getItem(storageKeys.locale)

    return stored === 'en' || stored === 'id' ? stored : 'system'
  } catch {
    return 'system'
  }
}

/** The language a choice resolves to right now, which is what i18next and dayjs are both given. */
export function resolveLanguage(choice: LanguageChoice): Language {
  return choice === 'system' ? languageFromDevice(navigator.language) : choice
}

/**
 * The instance, made here rather than taken from i18next's own default: a module that is created
 * where it is configured cannot pick up a second `init` from somewhere else in the bundle, and a
 * test that wants a clean catalog gets one by calling this again.
 *
 * Both catalogs are in `resources`, so a change of language re-renders the tree without a fetch and
 * without a `Suspense` boundary under it. `nsSeparator: false` because there is one namespace: a
 * message is free to hold a `:` without it being read as a namespace boundary.
 *
 * `lng` starts where the picker would start, not at `en`: a browser that asked for Indonesian must
 * not paint one English frame before the provider's first effect lands.
 */
export const i18n = createInstance()

void i18n.use(initReactI18next).init({
  resources,
  supportedLngs: [...languages],
  fallbackLng: 'en',
  lng: resolveLanguage(preferredLanguage()),
  nsSeparator: false,
  interpolation: {
    // React escapes what it renders, so escaping here would double it
    escapeValue: false,
  },
})
