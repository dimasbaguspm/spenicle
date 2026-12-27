import { Link } from '@tanstack/react-router'
import { Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useCreateImport } from '@/features/imports'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { reportStatus } from '@/shared/lib/status'
import { Panel } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { ChatHeader } from '../components/chat-header'
import { Composer } from '../components/composer'
import { ConversationList } from '../components/conversation-list'
import { MessageList } from '../components/message-list'
import { ProposalCard } from '../components/proposal-card'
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
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window === 'undefined' || window.innerWidth >= 768,
  )
  const [text, setText] = useState('')
  const [file, setFile] = useState<File>()
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [localError, setLocalError] = useState<string>()
  const [busyProposal, setBusyProposal] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)

  const summaries = conversations.data ?? []
  const effectiveRef = selectedRef === null ? (summaries[0]?.ref ?? '') : selectedRef
  const conversation = useAssistantConversation(effectiveRef)
  const accounts = meta.data?.accounts ?? []
  const active = effectiveRef === '' ? undefined : conversation.data
  const messages = active?.messages ?? []
  const proposals = active?.proposals ?? []
  const enabled = status.data?.enabled === true
  const working = sending || uploading

  const messageCount = messages.length
  const proposalCount = proposals.length

  useEffect(() => {
    const node = scrollRef.current
    if (node === null || (messageCount === 0 && proposalCount === 0 && !sending)) {
      return
    }

    node.scrollTop = node.scrollHeight
  }, [messageCount, proposalCount, sending])

  const hasSavedProvider = (status.data?.providers ?? []).some((provider) => provider.saved)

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

  const sendMessage = async () => {
    if (file === undefined) {
      await runSend(text)

      return
    }

    const prompt = text.trim() === '' ? t('assistant.statementPrompt') : text
    setLocalError(undefined)
    setUploading(true)

    try {
      const batch = await createImport.mutateAsync({
        file,
        idempotencyKey: `statement-${Date.now().toString(36)}`,
      })
      setFile(undefined)
      await runSend(prompt, batch.ref)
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
    <div className="mx-auto flex h-[calc(100dvh-10rem)] min-h-[32rem] w-full flex-col">
      <Panel className="flex h-full min-h-0 flex-col overflow-hidden rounded-2xl">
        <ChatHeader
          status={status.data}
          sidebarOpen={sidebarOpen}
          onToggleSidebar={() => {
            setSidebarOpen((open) => !open)
          }}
          onConfigure={(provider) => {
            configure.mutate(provider, {
              onSuccess: () => {
                reportStatus({ tone: 'done', message: t('assistant.savedToast') })
              },
            })
          }}
          onNewChat={() => {
            setSelectedRef('')
            setLocalError(undefined)
          }}
        />

        <div className="relative flex min-h-0 flex-1">
          {sidebarOpen ? (
            <>
              <button
                type="button"
                className="absolute inset-0 z-10 bg-black/30 md:hidden"
                aria-label={t('assistant.hideConversations')}
                onClick={() => {
                  setSidebarOpen(false)
                }}
              />
              <ConversationList
                summaries={summaries}
                selectedRef={effectiveRef}
                onSelect={(ref) => {
                  setSelectedRef(ref)
                  setLocalError(undefined)
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setSidebarOpen(false)
                  }
                }}
                onNew={() => {
                  setSelectedRef('')
                  setLocalError(undefined)
                  if (typeof window !== 'undefined' && window.innerWidth < 768) {
                    setSidebarOpen(false)
                  }
                }}
              />
            </>
          ) : null}

          <div className="flex min-w-0 flex-1 flex-col">
            {status.data === undefined ? (
              <div className="flex flex-1 items-center justify-center p-6">
                <Text as="p" tone="muted">
                  {status.error === null ? t('common.loading') : apiError(status.error)}
                </Text>
              </div>
            ) : (
              <>
                <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6">
                  <div className="flex w-full flex-col gap-4">
                    {messages.length === 0 && !sending ? (
                      <div className="flex flex-col items-center gap-3 py-12 text-center">
                        <span
                          className="border-accent/30 bg-accent/10 text-accent flex size-11 items-center justify-center rounded-full border"
                          aria-hidden="true"
                        >
                          <Sparkles className="size-5" strokeWidth={1.75} />
                        </span>
                        <Text as="h2" tone="title" className="text-lg">
                          {t('assistant.emptyTitle')}
                        </Text>
                        {enabled ? null : !hasSavedProvider ? (
                          <Text as="p" tone="caption" className="text-text-faint max-w-sm">
                            {t('assistant.providerNone')}{' '}
                            <Link
                              to="/manage/reading"
                              className="text-accent underline underline-offset-2"
                            >
                              {t('assistant.openReading')}
                            </Link>
                          </Text>
                        ) : null}
                      </div>
                    ) : (
                      <MessageList messages={messages} sending={sending} />
                    )}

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
                  </div>
                </div>

                <Composer
                  text={text}
                  onText={setText}
                  file={file}
                  onFile={setFile}
                  enabled={enabled}
                  sending={sending}
                  uploading={uploading}
                  error={shownError}
                  onClearFile={() => {
                    setFile(undefined)
                  }}
                  onSend={() => {
                    if (!working) {
                      void sendMessage()
                    }
                  }}
                />
              </>
            )}
          </div>
        </div>
      </Panel>
    </div>
  )
}
