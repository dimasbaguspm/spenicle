import type { Catalogue } from './en'

/**
 * A catalogue's shape, taken from `en`: the same keys, in another language.
 *
 * A plural message keeps only `_other`. Indonesian does not inflect for number — `1 entri` and
 * `2 entri` are the same word — and `Intl.PluralRules` answers `other` alone for `id`, so an
 * `_one` key would be a line that can never be reached. Requiring it would make every language
 * declare a branch it must not use.
 */
export type Translations<T> = T extends string
  ? string
  : { [K in keyof T as K extends `${string}_one` ? never : K]: Translations<T[K]> }

export type IdCatalogue = Translations<Catalogue>
