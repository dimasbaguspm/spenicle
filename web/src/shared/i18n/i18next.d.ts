import type { Catalogue } from './locales/en'

/**
 * The keys are the English catalog's, checked at the call site: `t('nav.registr')` is a `tsgo`
 * error, not an English word on screen in the other language.
 *
 * It has to be a module augmentation (`declare module`) and not an export, which is why this file
 * carries no imports beyond the type it reuses.
 */
declare module 'i18next' {
  // oxlint-disable-next-line typescript/consistent-type-definitions -- module augmentation is always an interface
  interface CustomTypeOptions {
    defaultNS: 'translation'
    resources: {
      translation: Catalogue
    }
  }
}
