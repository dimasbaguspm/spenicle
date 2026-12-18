import dayjs from 'dayjs'
// oxlint-disable-next-line import/no-unassigned-import -- dayjs registers a locale by importing it
import 'dayjs/locale/id'
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

import { storageKeys } from '@/shared/constant/storage'
import { postToServiceWorker } from '@/shared/lib/sw-bridge'
import { useBroadcastStorage } from '@/shared/hooks/use-broadcast-storage'
import { i18n, resolveLanguage, type Language, type LanguageChoice } from '@/shared/i18n'

type LocaleState = {
  /** the language on screen now */
  language: Language
  choice: LanguageChoice
  setLanguage: (next: LanguageChoice) => void
}

const storageKey = storageKeys.locale

const LanguageContext = createContext<LocaleState | undefined>(undefined)

export function useLocale(): LocaleState {
  const value = useContext(LanguageContext)

  if (value === undefined) {
    throw new Error('useLocale is only available inside <LocaleProvider>')
  }

  return value
}

/**
 * Which of the two catalogs is on screen, decided the way the theme is: no stored choice means the
 * device's own tag and keeps following it, and the moment somebody picks one that choice is kept.
 *
 * The whole effect of the choice is three assignments — i18next's language, the document's `lang`
 * and dayjs's locale — and every screen reads the first through `useTranslation`, so a change
 * repaints the tree without a reload and without a request.
 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [choice, setChoice] = useBroadcastStorage<LanguageChoice>(
    storageKey,
    (raw) => (raw === 'en' || raw === 'id' ? raw : 'system'),
    (value) => (value === 'system' ? null : value),
  )
  const [device, setDevice] = useState(() => resolveLanguage('system'))
  const language: Language = choice === 'system' ? device : choice

  // the device tag can change under a running tab — a system language switch, a keyboard — and
  // "match the device" has to mean it, so it is watched rather than read once
  useEffect(() => {
    const onChange = () => {
      setDevice(resolveLanguage('system'))
    }

    window.addEventListener('languagechange', onChange)

    return () => {
      window.removeEventListener('languagechange', onChange)
    }
  }, [])

  useEffect(() => {
    void i18n.changeLanguage(language)
    document.documentElement.lang = language
    dayjs.locale(language)
    postToServiceWorker({ type: 'SET_LOCALE', locale: language })
  }, [language])

  const value = useMemo(
    () => ({ language, choice, setLanguage: setChoice }),
    [language, choice, setChoice],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}
