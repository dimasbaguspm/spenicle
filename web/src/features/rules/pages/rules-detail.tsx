import { Link, useParams } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody } from '@/shared/ui/primitives/panel'
import { Facts, Fact } from '@/shared/ui/primitives/facts'
import { Text } from '@/shared/ui/primitives/text'
import { useMeta } from '@/shared/hooks/use-meta'
import { usePatchRule, useRules } from '../queries'
import { cn } from '@/shared/lib/cn'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useRuleDetailCopy } from '../copy'
import { DateFormat, formatDate } from '@/shared/lib/date'
import { deeplink } from '@/shared/lib/deeplink'
import { absent } from '@/shared/lib/text'

/**
 * One rule, whole: the pattern it matches, where it looks, the category it answers with, and the
 * two things a person does to it — archive it while the merchant is gone, or edit what it says.
 */
export function RuleDetailPage() {
  const { ref } = useParams({ from: '/manage/rules/$ref' })
  const meta = useMeta()
  const patch = usePatchRule()
  const held = useRules({ limit: 200, include_archived: 'true' })

  const { t } = useTranslation()
  const apiError = useApiError()
  const rule = held.data?.rules.find((row) => row.ref === ref)
  const copy = useRuleDetailCopy(rule?.pattern ?? t('rule.detail.title'))
  const category = (meta.data?.accounts ?? []).find((account) => account.ref === rule?.category_ref)

  return (
    <div className="space-y-6">
      <PageHeader
        {...copy}
        action={
          <Link
            to="/manage/rules/$ref/edit"
            params={{ ref }}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            <Pencil className="size-3.5" aria-hidden="true" strokeWidth={2} />
            {t('rule.edit')}
          </Link>
        }
      />

      {held.isPending ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('common.loading')}
            </Text>
          </PanelBody>
        </Panel>
      ) : rule === undefined ? (
        <Panel>
          <PanelBody>
            <Text as="p" tone="muted">
              {t('credential.noRuleRef')}
            </Text>
          </PanelBody>
        </Panel>
      ) : (
        <Panel>
          <PanelBody gap="3">
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <Text as="p" tone="section" className="font-mono">
                {rule.pattern}
              </Text>
              <Text as="p" tone="caption" className="text-text-faint">
                {rule.archived ? t('status.archived') : t('status.active')}
              </Text>
            </div>

            <Facts className="border-border grid gap-y-2 border-t pt-3 text-sm">
              <Fact
                label={t('rule.detail.looksIn')}
                value={rule.field === 'note' ? t('rule.form.note') : t('rule.form.payee')}
              />
              <Fact
                label={t('rule.detail.matches')}
                value={
                  rule.match_kind === 'contains'
                    ? t('rule.form.contains')
                    : rule.match_kind === 'prefix'
                      ? t('rule.form.prefix')
                      : rule.match_kind === 'exact'
                        ? t('rule.form.exact')
                        : (rule.match_kind ?? absent)
                }
              />
              <Fact label={t('rule.detail.category')}>
                {category === undefined ? (
                  absent
                ) : (
                  <Anchor {...deeplink.category(category.ref)}>{category.name}</Anchor>
                )}
              </Fact>
              <Fact label={t('rule.detail.priority')} value={String(rule.priority)} />
              <Fact
                label={t('rule.detail.created')}
                value={formatDate(rule.created_at, DateFormat.Timestamp)}
              />
              <Fact label={t('rule.detail.ref')} mono>
                <RefAnchor to="/manage/rules/$ref" value={rule.ref} />
              </Fact>
            </Facts>

            <div className="flex justify-end">
              <Button
                tone="quiet"
                size="sm"
                loading={patch.isPending}
                onClick={() => {
                  patch.mutate({ ref, body: { archived: !rule.archived } })
                }}
              >
                {rule.archived ? t('rule.detail.restore') : t('rule.detail.archive')}
              </Button>
            </div>

            {patch.error === null ? null : (
              <Text as="p" tone="caption" className="text-danger" role="alert">
                {apiError(patch.error)}
              </Text>
            )}
          </PanelBody>
        </Panel>
      )}
    </div>
  )
}
