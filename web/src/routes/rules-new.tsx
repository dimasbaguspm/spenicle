import { useNavigate } from '@tanstack/react-router'

import { PageHeader } from '@/components/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { Form } from '@/components/primitives/form'
import { useMeta } from '@/hooks/queries/use-meta'
import { useCreateRule } from '@/hooks/queries/use-rules'
import { RuleFields, newRuleCopy, ruleBody, ruleResolver, type RuleFormValues } from '@/modules'

/** One rule, taught once: a pattern, where to look, how to match and the category it answers. */
export function NewRulePage() {
  const navigate = useNavigate()
  const meta = useMeta()
  const create = useCreateRule()

  const accounts = meta.data?.accounts ?? []
  const defaultCategory = accounts.find((account) => account.kind === 'expense')?.ref ?? ''

  return (
    <div className="space-y-6">
      <PageHeader {...newRuleCopy} />

      <Panel>
        <PanelBody>
          <PanelHead eyebrow="Pattern" />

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
              submitLabel="Save rule"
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
              Loading the categories to point at
            </Text>
          )}

          {create.error === null ? null : (
            <Text as="p" tone="caption" className="text-danger pt-3" role="alert">
              {create.error.message}
            </Text>
          )}
        </PanelBody>
      </Panel>
    </div>
  )
}
