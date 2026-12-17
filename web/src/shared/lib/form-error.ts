/**
 * The one thing a resolver may put in a form's `root` error.
 *
 * A resolver runs before a component does, so it cannot read `t` — and Effect's own message
 * ("Expected NonEmptyString") is developer prose, not a sentence for a reader. So the resolver says
 * *that* the form is invalid with this key, and `Form` is the one place that turns it into words.
 */
export const invalidFormKey = 'common.invalidForm'

/**
 * The field messages a resolver may set. They are keys for the same reason `invalidFormKey` is: the
 * `*Field` primitives are the only components that render a field error, so they are the one place
 * that turns a key into the reader's sentence.
 */
export type FieldErrorKey =
  | 'form.pickAmount'
  | 'form.pickCategory'
  | 'form.pickAccount'
  | 'form.pickDay'
