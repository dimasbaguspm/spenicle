import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import type { Resolver } from 'react-hook-form'

import type { PayeeCreate } from '@/shared/api/types'

/** An empty string is "no default", which the API takes as the field being absent. */
export const payeeForm = Schema.Struct({
  name: Schema.NonEmptyString,
  accountRef: Schema.String,
  categoryRef: Schema.String,
  /** microdegrees, written by the place button and absent until someone stands in the shop */
  latE6: Schema.UndefinedOr(Schema.Number),
  lngE6: Schema.UndefinedOr(Schema.Number),
})

export type PayeeFormValues = typeof payeeForm.Type

export const payeeResolver: Resolver<PayeeFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(payeeForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

export const emptyPayeeForm = {
  name: '',
  accountRef: '',
  categoryRef: '',
  latE6: undefined,
  lngE6: undefined,
}

/**
 * The body both create and patch take: a ref the form left empty is simply not sent.
 *
 * A place is a pair, and clearing one is an instruction rather than an absence: JSON has no way to
 * say "the field is there and it is nothing", so a payee that was placed and is now not sends
 * `clear_place`, and a patch that never touched the point leaves it alone.
 */
export function payeeBody(
  values: PayeeFormValues,
  previous?: { lat_e6?: number | undefined },
): PayeeCreate & { clear_place?: boolean } {
  const placed = values.latE6 !== undefined && values.lngE6 !== undefined
  const wasPlaced = previous?.lat_e6 !== undefined

  return {
    name: values.name,
    ...(values.accountRef === '' ? {} : { default_account_ref: values.accountRef }),
    ...(values.categoryRef === '' ? {} : { default_category_ref: values.categoryRef }),
    ...(placed ? { lat_e6: values.latE6, lng_e6: values.lngE6 } : {}),
    ...(!placed && wasPlaced ? { clear_place: true } : {}),
  }
}
