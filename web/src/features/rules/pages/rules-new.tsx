import { useNavigate } from '@tanstack/react-router'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { useTranslation } from 'react-i18next'

import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { Form } from '@/shared/ui/primitives/form'
import { useMeta } from '@/shared/hooks/use-meta'
import { useCreateRule } from '../queries'
import { RuleFields, ruleBody, ruleResolver, type RuleFormValues } from '../components/rule-fields'
import { useNewRuleCopy } from '../copy'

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
