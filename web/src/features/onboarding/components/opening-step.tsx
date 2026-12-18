import { Plus, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'

import {
  emptyOpening,
  reamount,
  rekind,
  removeOpening,
  rename,
  type OpeningDraft,
} from '../model/draft'
import { openingKinds } from '../model/steps'

/**
 * What the ledger already holds, one row per account. A row that is named but amountless blocks the
 * step: an opening balance of "nothing" and a balance nobody typed are different answers.
 */
export function OpeningStep({
  drafts,
  currency,
  ready,
  onChange,
}: {
  drafts: readonly OpeningDraft[]
  currency: string
  ready: boolean
  onChange: (next: readonly OpeningDraft[]) => void
}) {
  const { t } = useTranslation()
  const nextKey = drafts.reduce((highest, draft) => Math.max(highest, draft.key), 0) + 1
  const kinds = openingKinds.map((kind) => ({
    value: kind.value,
    label: t(`setup.accounts.kinds.${kind.value}`),
  }))

  return (
    <section className="space-y-4">
      <Text as="p" tone="muted" className="text-sm">
        {t('setup.accounts.intro')}
      </Text>

      {drafts.length === 0 ? (
        <Text as="p" tone="caption" className="text-text-faint">
          {t('setup.accounts.none')}
        </Text>
      ) : (
        <List className="space-y-3">
          {drafts.map((draft) => (
            <ListItem
              key={draft.key}
              className="border-border grid gap-3 rounded-md border p-3 sm:grid-cols-[minmax(0,1fr)_10rem_10rem_auto] sm:items-start"
            >
              <Field label={t('setup.accounts.account')} className="min-w-0">
                <TextInput
                  name={`account-${String(draft.key)}`}
                  placeholder={t('setup.accounts.accountPlaceholder')}
                  value={draft.name}
                  onChange={(event) => {
                    onChange(rename(drafts, draft.key, event.target.value))
                  }}
                />
              </Field>
              <Field label={t('setup.accounts.kind')} className="min-w-0">
                <SelectInput
                  value={draft.kind}
                  options={kinds}
                  onChange={(next) => {
                    onChange(
                      rekind(drafts, draft.key, next === 'liability' ? 'liability' : 'asset'),
                    )
                  }}
                />
              </Field>
              <Field label={t('setup.accounts.amount', { currency })} className="min-w-0">
                <TextInput
                  name={`amount-${String(draft.key)}`}
                  inputMode="decimal"
                  placeholder="0"
                  value={draft.amount}
                  onChange={(event) => {
                    onChange(reamount(drafts, draft.key, event.target.value))
                  }}
                />
              </Field>
              <div className="flex items-end">
                <Button
                  tone="quiet"
                  size="sm"
                  aria-label={t('setup.accounts.remove', {
                    name: draft.name === '' ? t('setup.accounts.thisAccount') : draft.name,
                  })}
                  onClick={() => {
                    onChange(removeOpening(drafts, draft.key))
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </ListItem>
          ))}
        </List>
      )}

      <Button
        tone="quiet"
        size="sm"
        leadingIcon={Plus}
        onClick={() => {
          onChange([...drafts, emptyOpening(nextKey)])
        }}
      >
        {t('setup.accounts.add')}
      </Button>

      {ready ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {t('setup.accounts.needsAmount')}
        </Text>
      )}

      <Text as="p" tone="caption" className="text-text-faint">
        {t('setup.accounts.liability')}
      </Text>
    </section>
  )
}
