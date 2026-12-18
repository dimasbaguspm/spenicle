import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from '@tanstack/react-router'
import { Check, Copy } from 'lucide-react'

import type { TokenIssued } from '@/shared/api/types'
import { Button, buttonStyles } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel, PanelBody, PanelHead } from '@/shared/ui/primitives/panel'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { useCreateToken } from '../queries'
import { useApiError } from '@/shared/hooks/use-api-error'
import { useMeta } from '@/shared/hooks/use-meta'
import { cn } from '@/shared/lib/cn'
import { deeplink } from '@/shared/lib/deeplink'
import { useNewTokenCopy } from '../copy'

/** What each scope buys, in the words of the route it opens: the catalogue is the API's. */
const scopeSays: Record<string, string> = {
  '*': 'access.newToken.star',
  admin: 'access.newToken.admin',
  'entries:read': 'read entries, and view one entry',
  'entries:write': 'post, correct and tick an entry off',
  'accounts:read': 'accounts, categories and their balances',
  'accounts:write': 'create, rename and archive one',
  'payees:read': 'the merchant list',
  'payees:write': 'create, rename and archive one',
  'captures:read': 'the capture queue',
  'captures:write': 'queue a photo or a note, and approve it',
  'recurring:read': 'the schedules',
  'recurring:write': 'create, pause and end one',
  'imports:read': 'statement drafts',
  'imports:write': 'upload a statement and commit its rows',
  'exports:read': 'the export queue and its files',
  'exports:write': 'queue an export job',
  'analytics:read': 'the year in view',
  'analytics:write': 'the analytics write path',
  'categorization:read': 'the filing rules and their suggestions',
  'categorization:write': 'create and change a rule',
  'rates:read': 'what one currency is worth in another',
  'dashboard:read': 'the landing screen’s one call',
  'settings:read': 'the instance settings and this shell’s bootstrap',
  'audit:read': 'the journal',
}

/**
 * Minting, as its own page: a name, the scopes it may use, and then the one screen where the
 * plaintext exists. The scope list comes from `GET /api/meta`, so this form can never offer a
 * scope the API would refuse.
 */
export function AccessTokenNewPage() {
  const { t } = useTranslation()
  const apiError = useApiError()
  const header = useNewTokenCopy()
  const navigate = useNavigate()
  const meta = useMeta()
  const create = useCreateToken()
  const [name, setName] = useState('')
  const [picked, setPicked] = useState<readonly string[]>(['entries:read'])
  const [issued, setIssued] = useState<TokenIssued>()
  const [copied, setCopied] = useState(false)

  const catalogue = meta.data?.scopes ?? []

  const copy = async (token: string) => {
    await navigator.clipboard.writeText(token)
    setCopied(true)
  }

  const toggle = (scope: string) => {
    setPicked((current) =>
      current.includes(scope) ? current.filter((each) => each !== scope) : [...current, scope],
    )
  }

  if (issued?.token !== undefined) {
    return (
      <div className="space-y-6">
        <PageHeader {...header} />

        <Panel>
          <PanelBody gap="4">
            <PanelHead
              eyebrow={t('access.newToken.onceEyebrow')}
              title={t('access.newToken.onceTitle')}
            />
            <Text as="p" tone="muted">
              {t('credential.plaintextOnce')}
            </Text>
            <div className="flex flex-wrap items-center gap-2">
              <Text
                as="p"
                tone="code"
                className="bg-surface-sunken min-w-0 flex-1 break-all rounded-md px-3 py-2"
              >
                {issued.token}
              </Text>
              <Button
                tone="quiet"
                leadingIcon={copied ? Check : Copy}
                onClick={() => {
                  void copy(issued.token)
                }}
              >
                {copied ? t('access.newToken.copied') : t('access.newToken.copy')}
              </Button>
            </div>
            <Text as="p" tone="caption" className="text-text-faint">
              Send it as `Authorization: Bearer &lt;token&gt;`. It answers{' '}
              {issued.scopes.join(', ')} and nothing else, and it can never mint another credential.
            </Text>
          </PanelBody>
        </Panel>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            {...deeplink.accessTokens()}
            className={cn(buttonStyles({ tone: 'quiet', size: 'sm' }))}
          >
            {t('credential.backToTokens')}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader {...header} />

      <Panel>
        <PanelBody gap="5">
          <Field
            label={t('access.newToken.name')}
            error={create.error === null ? undefined : apiError(create.error)}
          >
            <TextInput
              name="token-name"
              placeholder="cron, phone, the script"
              value={name}
              onChange={(event) => {
                setName(event.target.value)
              }}
            />
          </Field>

          <div className="space-y-2">
            <Text as="p" tone="section">
              {t('access.newToken.scopes')}
            </Text>
            <Text as="p" tone="caption" className="text-text-faint">
              {meta.isPending
                ? t('access.newToken.reading')
                : t('access.newToken.picked', { count: picked.length })}
            </Text>
            <ul className="divide-border divide-y">
              {catalogue.map((scope) => {
                const on = picked.includes(scope)

                return (
                  <li key={scope}>
                    <label
                      htmlFor={`scope-${scope}`}
                      aria-label={scope}
                      className="hover:bg-surface-raised/50 flex cursor-pointer items-start gap-3 py-2.5"
                    >
                      <input
                        id={`scope-${scope}`}
                        type="checkbox"
                        checked={on}
                        className="accent-primary mt-1 size-3.5"
                        onChange={() => {
                          toggle(scope)
                        }}
                      />
                      <span className="min-w-0 space-y-0.5">
                        <span className="text-text block font-mono text-[0.8125rem]">{scope}</span>
                        <span className="text-text-muted block text-xs">
                          {scopeSays[scope] ?? 'a scoped route group'}
                        </span>
                      </span>
                    </label>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="border-border flex flex-wrap items-center gap-2 border-t pt-4">
            <Button
              loading={create.isPending}
              disabled={name.trim() === '' || picked.length === 0}
              onClick={() => {
                create.mutate(
                  { name: name.trim(), scopes: [...picked] },
                  {
                    onSuccess: (token) => {
                      setIssued(token)
                    },
                  },
                )
              }}
            >
              {t('credential.mintIt')}
            </Button>
            <Button
              tone="ghost"
              onClick={() => {
                void navigate(deeplink.accessTokens())
              }}
            >
              {t('common.cancel')}
            </Button>
          </div>
        </PanelBody>
      </Panel>
    </div>
  )
}
