import { Send } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useCreateImport } from '@/features/imports'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { isMoneyKind } from '@/shared/lib/account'
import { reportStatus } from '@/shared/lib/status'
import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { TextAreaInput } from '@/shared/ui/primitives/text-area-input'
import { ConversationList } from '../components/conversation-list'
import { MessageList } from '../components/message-list'
import { ProposalCard } from '../components/proposal-card'
import { ProviderBar } from '../components/provider-bar'
import { UploadPanel } from '../components/upload-panel'
import {
  useApplyAssistantProposal,
  useAssistantConversation,
  useAssistantConversations,
  useAssistantStatus,
  useConfigureAssistant,
  useCreateAssistantConversation,
  useRejectAssistantProposal,
  useSendAssistantMessage,
} from '../queries'

export function AssistantPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const meta = useMeta()
  const status = useAssistantStatus()
  const conversations = useAssistantConversations()
  const createConversation = useCreateAssistantConversation()
  const send = useSendAssistantMessage()
  const configure = useConfigureAssistant()
  const createImport = useCreateImport()
  const apply = useApplyAssistantProposal()
  const reject = useRejectAssistantProposal()

  const [selectedRef, setSelectedRef] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [file, setFile] = useState<File>()
  const [fileKey, setFileKey] = useState(0)
  const [accountRef, setAccountRef] = useState('')
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [localError, setLocalError] = useState<string>()
  const [busyProposal, setBusyProposal] = useState('')

  const summaries = conversations.data ?? []
  const effectiveRef = selectedRef === null ? (summaries[0]?.ref ?? '') : selectedRef
  const conversation = useAssistantConversation(effectiveRef)
  const accounts = meta.data?.accounts ?? []
  const active = effectiveRef === '' ? undefined : conversation.data
  const messages = active?.messages ?? []
  const proposals = active?.proposals ?? []
  const enabled = status.data?.enabled === true
  const working = sending || uploading
  const uploadAccounts = accounts.filter(
    (account) => isMoneyKind(account.kind) && !account.archived,
  )
  const accountOptions = [
    { label: t('import.create.unsortedOption'), value: '' },
    ...uploadAccounts.map((account) => ({ label: account.name, value: account.ref })),
  ]

  const runSend = async (prompt: string, importRef?: string) => {
    if (prompt.trim() === '') {
      setLocalError(t('assistant.errorNoText'))

      return
    }

    setLocalError(undefined)
    setSending(true)

    try {
      let ref = effectiveRef
      if (ref === '') {
        const created = await createConversation.mutateAsync()
        ref = created.ref
        setSelectedRef(ref)
      }

      await send.mutateAsync({
        ref,
        text: prompt.trim(),
        ...(importRef === undefined ? {} : { importRef }),
      })
      setText('')
    } catch (error) {
      setLocalError(apiError(error))
    } finally {
      setSending(false)
    }
  }

  const upload = async () => {
    if (file === undefined) {
      return
    }

    setLocalError(undefined)
    setUploading(true)

    try {
      const batch = await createImport.mutateAsync({
        file,
        idempotencyKey: `statement-${Date.now().toString(36)}`,
        ...(accountRef === '' ? {} : { accountRef }),
      })
      setFile(undefined)
      setFileKey((key) => key + 1)
      reportStatus({ tone: 'done', message: t('assistant.uploadedToast') })
      await runSend(t('assistant.statementPrompt'), batch.ref)
    } catch (error) {
      setLocalError(apiError(error))
    } finally {
      setUploading(false)
    }
  }

  const mutationError =
    configure.error ?? apply.error ?? reject.error ?? send.error ?? createImport.error
  const shownError = localError ?? (mutationError === null ? undefined : apiError(mutationError))

  return (
    <div className="space-y-6">
      <PageHeader
        items={[{ label: t('assistant.crumb') }]}
        title={t('assistant.title')}
        subtitle={t('assistant.subtitle')}
      />

      {status.data === undefined ? (
        <Panel pad="md">
          <Text as="p" tone="muted">
            {status.error === null ? t('common.loading') : apiError(status.error)}
          </Text>
        </Panel>
      ) : (
        <>
          <ProviderBar
            status={status.data}
            busy={configure.isPending}
            error={configure.error === null ? undefined : apiError(configure.error)}
            onProvider={(provider) => {
              configure.mutate(provider, {
                onSuccess: () => {
                  reportStatus({ tone: 'done', message: t('assistant.savedToast') })
                },
              })
            }}
          />

          <div className="grid gap-4 md:grid-cols-[16rem_1fr]">
            <ConversationList
              summaries={summaries}
              selectedRef={effectiveRef}
              onSelect={(ref) => {
                setSelectedRef(ref)
                setLocalError(undefined)
              }}
              onNew={() => {
                setSelectedRef('')
                setLocalError(undefined)
              }}
            />

            <div className="space-y-4">
              <Panel>
                <PanelBody gap="4">
                  <PanelHead eyebrow={t('assistant.chat')} />
                  <MessageList messages={messages} />

                  {proposals.map((proposal) => (
                    <ProposalCard
                      key={proposal.ref}
                      proposal={proposal}
                      accounts={accounts}
                      busy={busyProposal === proposal.ref || apply.isPending || reject.isPending}
                      onApply={(ref) => {
                        setBusyProposal(ref)
                        apply.mutate(ref, {
                          onSuccess: () => {
                            reportStatus({ tone: 'done', message: t('assistant.applyToast') })
                          },
                          onSettled: () => {
                            setBusyProposal('')
                          },
                        })
                      }}
                      onReject={(ref) => {
                        setBusyProposal(ref)
                        reject.mutate(ref, {
                          onSuccess: () => {
                            reportStatus({ tone: 'done', message: t('assistant.rejectToast') })
                          },
                          onSettled: () => {
                            setBusyProposal('')
                          },
                        })
                      }}
                    />
                  ))}

                  <form
                    className="space-y-2"
                    onSubmit={(event) => {
                      event.preventDefault()
                      void runSend(text)
                    }}
                  >
                    <Field label={t('assistant.message')}>
                      <TextAreaInput
                        value={text}
                        rows={3}
                        placeholder={t('assistant.placeholder')}
                        onChange={(event) => {
                          setText(event.target.value)
                        }}
                      />
                    </Field>
                    <div className="flex items-center justify-between gap-3">
                      <Text as="p" tone="caption" className="text-text-faint">
                        {sending ? t('assistant.thinking') : enabled ? '' : t('assistant.offHint')}
                      </Text>
                      <Button
                        type="submit"
                        leadingIcon={Send}
                        loading={sending}
                        disabled={!enabled || uploading || text.trim() === ''}
                      >
                        {t('assistant.send')}
                      </Button>
                    </div>
                  </form>
                </PanelBody>
              </Panel>

              <UploadPanel
                accounts={accountOptions}
                fileKey={fileKey}
                file={file}
                accountRef={accountRef}
                enabled={enabled}
                busy={working}
                uploading={uploading}
                onFile={setFile}
                onAccount={setAccountRef}
                onUpload={() => {
                  void upload()
                }}
              />
            </div>
          </div>
        </>
      )}

      {shownError === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {shownError}
        </Text>
      )}
    </div>
  )
}
