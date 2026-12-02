import { Button } from '@/components/primitives/button'
import { Field } from '@/components/primitives/field'
import { Panel } from '@/components/primitives/panel'
import { SwitchInput } from '@/components/primitives/switch-input'
import { TagsInput } from '@/components/primitives/tags-input'
import { useTranslation } from 'react-i18next'

import { Text } from '@/components/primitives/text'

/** What intake polls, and which senders may become captures: the allowlist is the whole policy. */
export function PollingPanel({
  enabled,
  allowlist,
  connected,
  summary,
  pending,
  errors,
  onEnabled,
  onAllowlist,
  onSave,
  onPoll,
}: {
  enabled: boolean
  allowlist: readonly string[]
  connected: boolean
  /** the last run's counts, as one line, or nothing when it has never run */
  summary: string | undefined
  pending: { save: boolean; poll: boolean }
  errors: { save: string | undefined; poll: string | undefined }
  onEnabled: (next: boolean) => void
  onAllowlist: (next: string[]) => void
  onSave: () => void
  onPoll: () => void
}) {
  const { t } = useTranslation()

  return (
    <Panel>
      <section className="space-y-4 p-5 sm:p-6">
        <Text as="p" tone="section">
          {t('intake.polling')}
        </Text>

        <SwitchInput checked={enabled} label={t('intake.poll')} onCheckedChange={onEnabled} />

        <Field label={t('intake.allowed')}>
          <TagsInput
            value={[...allowlist]}
            placeholder="bank.example"
            onValueChange={onAllowlist}
          />
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <Button tone="quiet" loading={pending.save} onClick={onSave}>
            {t('common.save')}
          </Button>
          <Button loading={pending.poll} disabled={!connected} onClick={onPoll}>
            {t('credential.pollNow')}
          </Button>
          {summary === undefined ? null : (
            <Text as="span" tone="caption" className="text-text-muted">
              {summary}
            </Text>
          )}
        </div>

        {[errors.save, errors.poll].map((message) =>
          message === undefined ? null : (
            <Text key={message} as="p" tone="caption" className="text-danger" role="alert">
              {message}
            </Text>
          ),
        )}
      </section>
    </Panel>
  )
}
