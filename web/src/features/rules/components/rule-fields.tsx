import { Schema } from 'effect'
import { invalidFormKey } from '@/shared/lib/form-error'
import type { Resolver } from 'react-hook-form'
import { useTranslation } from 'react-i18next'

import type { Account, Rule, RuleCreate, RulePatch } from '@/shared/api/types'
import { SelectField, TextField } from '@/shared/ui/primitives/form'
import { isCategoryKind } from '@/shared/lib/account'

export const ruleForm = Schema.Struct({
  pattern: Schema.String.pipe(Schema.check(Schema.isMinLength(2))),
  field: Schema.NonEmptyString,
  matchKind: Schema.NonEmptyString,
  categoryRef: Schema.NonEmptyString,
  priority: Schema.String,
})

export type RuleFormValues = typeof ruleForm.Type

export const ruleResolver: Resolver<RuleFormValues> = (values) => {
  try {
    return { values: Schema.decodeUnknownSync(ruleForm)(values), errors: {} }
  } catch {
    // the catalog's sentence, not Effect's: a resolver runs outside a component and cannot read `t`
    return { values: {}, errors: { root: { type: 'validate', message: invalidFormKey } } }
  }
}

/** The two places a rule may look. Values only: the words are keys the form reads. */
export const ruleFieldOptions: readonly {
  key: 'rule.form.payee' | 'rule.form.note'
  value: string
}[] = [
  { key: 'rule.form.payee', value: 'payee' },
  { key: 'rule.form.note', value: 'note' },
]

/** `exact` only ever applies to a payee name, so the note field offers the two substring kinds. */
export const ruleMatchOptions: readonly {
  key: 'rule.form.contains' | 'rule.form.prefix' | 'rule.form.exact'
  value: string
}[] = [
  { key: 'rule.form.contains', value: 'contains' },
  { key: 'rule.form.prefix', value: 'prefix' },
  { key: 'rule.form.exact', value: 'exact' },
]

/** The four fields that are the identity of a rule, and the priority that orders it. */
export function RuleFields({ accounts }: { accounts: readonly Account[] }) {
  const { t } = useTranslation()
  const fields = ruleFieldOptions.map((option) => ({
    value: option.value,
    label: t(option.key),
  }))
  const matches = ruleMatchOptions.map((option) => ({
    value: option.value,
    label: t(option.key),
  }))
  const categoryOptions = accounts
    .filter((account) => isCategoryKind(account.kind) && !account.archived)
    .map((account) => ({ label: account.name, value: account.ref }))

  return (
    <>
      <TextField<RuleFormValues>
        name="pattern"
        label={t('rule.form.pattern')}
        placeholder={t('rule.form.patternPlaceholder')}
      />
      <SelectField<RuleFormValues> name="field" label={t('rule.form.lookIn')} options={fields} />
      <SelectField<RuleFormValues>
        name="matchKind"
        label={t('rule.form.match')}
        options={matches}
      />
      <SelectField<RuleFormValues>
        name="categoryRef"
        label={t('rule.form.category')}
        options={categoryOptions}
        placeholder={t('rule.form.pickCategory')}
      />
      <TextField<RuleFormValues> name="priority" label={t('rule.form.priority')} placeholder="0" />
    </>
  )
}

const priority = (value: string): number => {
  const parsed = Number.parseInt(value, 10)

  return Number.isFinite(parsed) ? parsed : 0
}

export function ruleBody(values: RuleFormValues): RuleCreate {
  return {
    pattern: values.pattern,
    field: values.field,
    match_kind: values.matchKind,
    category_ref: values.categoryRef,
    priority: priority(values.priority),
  }
}

/** The identity is immutable, so an edit is the pattern, the category and the priority. */
export function rulePatch(values: RuleFormValues): RulePatch {
  return {
    pattern: values.pattern,
    category_ref: values.categoryRef,
    priority: priority(values.priority),
  }
}

export function ruleValues(rule: Rule): RuleFormValues {
  return {
    pattern: rule.pattern,
    field: rule.field,
    matchKind: rule.match_kind,
    categoryRef: rule.category_ref,
    priority: String(rule.priority),
  }
}
