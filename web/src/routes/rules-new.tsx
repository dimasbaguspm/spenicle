import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/hooks/use-api-error'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useMeta } from '@/hooks/queries/use-meta'
import { useCreateRule } from '@/hooks/queries/use-rules'
import { RuleFields, useNewRuleCopy, ruleBody, ruleResolver, type RuleFormValues } from '@/modules'

/** One rule, taught once: a pattern, where to look, how to match and the category it answers. */
export function NewRulePage() {
  const optionalError = useOptionalApiError()
  const { t } = useTranslation()
  const copy = useNewRuleCopy()
  const navigate = useNavigate()
  const meta = useMeta()
  const create = useCreateRule()

  const accounts = meta.data?.accounts ?? []
  const defaultCategory = accounts.find((account) => account.kind === 'expense')?.ref ?? ''

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow={t('rule.form.eyebrow')} />

          {meta.isSuccess ? (
            <Form<RuleFormValues>
              className="mt-4"
              defaultValues={{
                pattern: '',
                field: 'payee',
                matchKind: 'contains',
                categoryRef: defaultCategory,
                priority: '0',
              }}
              resolver={ruleResolver}
              submitLabel={t('rule.form.save')}
              onCancel={() => void navigate({ to: '/manage/rules' })}
              onSubmit={(values) => {
                create.mutate(ruleBody(values), {
                  onSuccess: async (rule) => {
                    await navigate({ to: '/manage/rules/$ref', params: { ref: rule.ref } })
                  },
                })
              }}
            >
              {() => <RuleFields accounts={accounts} />}
            </Form>
          ) : (
            <Text as="p" tone="muted" className="mt-3">
              {t('credential.loadingCategories')}
            </Text>
          )}

          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {optionalError(create.error)}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
