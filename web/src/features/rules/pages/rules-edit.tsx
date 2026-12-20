import { useNavigate, useParams } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePatchRule, useRules } from '../queries'
import {
  RuleFields,
  rulePatch,
  ruleResolver,
  ruleValues,
  type RuleFormValues,
} from '../components/rule-fields'
import { useEditRuleCopy } from '../copy'

/**
 * The pattern, the category and the priority. `field` and `match_kind` are the identity of a rule
 * and the API will not move them, so this page edits what a rule says, not what it looks at.
 */
export function EditRulePage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const apiError = useOptionalApiError()
  const { ref } = useParams({ from: '/manage/rules/$ref/edit' })
  const navigate = useNavigate()
  const meta = useMeta()
  const patch = usePatchRule()
  const held = useRules({ limit: 200, include_archived: 'true' })

  const rule = held.data?.rules.find((row) => row.ref === ref)
  const copy = useEditRuleCopy(rule?.pattern ?? t('rule.detail.title'), ref)
  const accounts = meta.data?.accounts ?? []

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('rule.form.eyebrow')} />

          {rule === undefined ? (
            <Text as="p" tone="muted" className="mt-3">
              {held.isPending
                ? t('account.balances.loading')
                : (apiError(held.error) ?? t('rule.detail.missing'))}
            </Text>
          ) : (
            <Form<RuleFormValues>
              className="mt-4"
              defaultValues={ruleValues(rule)}
              resolver={ruleResolver}
              submitLabel={t('rule.form.saveChanges')}
              onCancel={() => void navigate({ to: '/manage/rules/$ref', params: { ref } })}
              onSubmit={(values) => {
                patch.mutate(
                  { ref, body: rulePatch(values) },
                  {
                    onSuccess: async () => {
                      await navigate({ to: '/manage/rules/$ref', params: { ref } })
                    },
                  },
                )
              }}
            >
              {() => <RuleFields accounts={accounts} />}
            </Form>
          )}

          {patch.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {optionalError(patch.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
