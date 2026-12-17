import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'

import { useLocale } from '@/app/providers'

import { passwordMax, passwordMin, type PasswordProblem } from './steps'

const fallback = 'setup.password.rule'

/**
 * The password rule as the reader's own sentence. The rule itself is `passwordProblem`'s, which
 * decides and returns nothing but a code — so both screens that show it, the wizard and the rotate
 * form, say the same thing in the same language.
 *
 * The list of missing classes is joined by `Intl.ListFormat`: `and` is a word, `dan` is a word, and
 * a `join(', ')` here would decide for both.
 */
export function usePasswordProblemText(): (
  problem: PasswordProblem | undefined,
) => string | undefined {
  const { t } = useTranslation()
  const { language } = useLocale()
  const joined = useMemo(() => new Intl.ListFormat(language, { type: 'conjunction' }), [language])

  return useCallback(
    (problem) => {
      if (problem === undefined) {
        return
      }

      if (problem.kind === 'gaps') {
        return t(fallback, {
          list: joined.format(problem.gaps.map((gap) => t(`setup.password.gap.${gap}`))),
        })
      }

      return problem.kind === 'tooShort'
        ? t('setup.password.tooShort', { min: passwordMin })
        : t('setup.password.tooLong', { max: passwordMax })
    },
    [t, joined],
  )
}
