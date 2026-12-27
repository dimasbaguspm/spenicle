import { Link } from '@tanstack/react-router'
import { Check, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import type { AssistantProposal } from '../api'
import type { Account } from '@/shared/api/types'
import { Button } from '@/shared/ui/primitives/button'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'

function statusKey(status: AssistantProposal['status']) {
  return `assistant.status.${status}` as const
}

export function ProposalCard({
  proposal,
  accounts,
  busy,
  onApply,
  onReject,
}: {
  proposal: AssistantProposal
  accounts: Account[]
  busy: boolean
  onApply: (ref: string) => void
  onReject: (ref: string) => void
}) {
  const { t } = useTranslation()
  const payload = proposal.payload
  const categoryName = (ref: string) =>
    accounts.find((account) => account.ref === ref)?.name ?? ref.slice(0, 8)

  return (
    <Panel tone="sunken">
      <PanelBody gap="3">
        <PanelHead
          eyebrow={t('assistant.proposal')}
          action={
            <span className="border-border bg-surface text-text-muted rounded-full border px-2 py-0.5 font-mono text-[0.5625rem] tracking-[0.12em] uppercase">
              {t(statusKey(proposal.status))}
            </span>
          }
        />

        <ul className="space-y-1.5 text-sm">
          {payload.fixes.map((fix) => {
            const parts: string[] = []

            if (fix.status !== undefined) {
              parts.push(fix.status === 'accepted' ? t('assistant.accept') : t('assistant.skip'))
            }

            if (fix.category_ref !== undefined) {
              parts.push(t('assistant.setCategory', { category: categoryName(fix.category_ref) }))
            }

            return (
              <li key={`${String(fix.row_index)}-${fix.category_ref ?? ''}-${fix.status ?? ''}`}>
                {t('assistant.fixRow', { row: fix.row_index })}: {parts.join(' · ')}
              </li>
            )
          })}
        </ul>

        {payload.commit === true ? (
          <Text as="p" tone="caption">
            {t('assistant.commit')}
          </Text>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/manage/imports/$ref"
            params={{ ref: payload.batch_ref }}
            className="text-accent text-sm underline underline-offset-2"
          >
            {t('assistant.openImport')}
          </Link>
          {proposal.status === 'pending' ? (
            <div className="ms-auto flex items-center gap-2">
              <Button
                tone="quiet"
                size="sm"
                leadingIcon={X}
                disabled={busy}
                onClick={() => {
                  onReject(proposal.ref)
                }}
              >
                {t('assistant.reject')}
              </Button>
              <Button
                size="sm"
                leadingIcon={Check}
                loading={busy}
                onClick={() => {
                  onApply(proposal.ref)
                }}
              >
                {t('assistant.apply')}
              </Button>
            </div>
          ) : null}
        </div>
      </PanelBody>
    </Panel>
  )
}
