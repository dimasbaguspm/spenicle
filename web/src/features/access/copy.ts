import { useTranslation } from 'react-i18next'

/** The access index: one row per credential kind, and the sentence that keeps them apart. */
export function useAccessCopy() {
  const { t } = useTranslation()

  return {
    items: [{ label: t('manage.crumb'), to: '/manage' }, { label: t('access.crumb') }],
    title: t('access.index.title'),
    subtitle: t('access.index.subtitle'),
  }
}

/** The sessions screen: what it says at the top, and the trail it hangs under. */
export function useSessionsCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('access.sessions') },
    ],
    title: t('access.sessionsPage.title'),
    subtitle: t('access.sessionsPage.subtitle'),
  }
}

/** The token screen: the list, and the one call to action it carries. */
export function useTokensCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('access.tokens') },
    ],
    title: t('access.tokensPage.title'),
    subtitle: t('access.tokensPage.subtitle'),
  }
}

/** Minting is a page of its own, because picking scopes is a decision and not a side field. */
export function useNewTokenCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('access.tokens'), to: '/manage/access/token' },
      { label: t('access.new') },
    ],
    title: t('access.newToken.title'),
    subtitle: t('access.newToken.subtitle'),
  }
}

/** One credential, named: the facts it carries and the journal only it can explain. */
export function useTokenDetailCopy(name: string) {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('access.tokens'), to: '/manage/access/token' },
      { label: name },
    ],
    title: name,
    subtitle: t('access.tokenDetail.subtitle'),
  }
}

/** The same for a device: a session has no name to show, so the screen is the label. */
export function useSessionDetailCopy(device: string) {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('access.sessions'), to: '/manage/access/session' },
      { label: device },
    ],
    title: device,
    subtitle: t('access.sessionDetail.subtitle'),
  }
}

export function useGoogleCopy() {
  const { t } = useTranslation()

  return {
    items: [
      { label: t('manage.crumb'), to: '/manage' },
      { label: t('access.crumb'), to: '/manage/access' },
      { label: t('google.crumb') },
    ],
    title: t('google.title'),
    subtitle: t('google.subtitle'),
  }
}
