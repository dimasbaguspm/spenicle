import { Database, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useApp } from '@/app/providers'
import { useOptionalApiError } from '@/shared/hooks/use-api-error'
import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { SelectInput } from '@/shared/ui/primitives/select-input'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { DatabasePasswordDialog } from '../components'
import { useCreateDatabase, useDatabases, useSwitchDatabase } from '../queries'

const validName = (value: string) => /^[a-z0-9]{2,32}$/.test(value.trim().toLowerCase())

type PendingDatabaseChange =
  | { kind: 'switch'; name: string }
  | { kind: 'create'; name: string; currency: string }

/** One instance, several independent ledgers: create a database, then switch this browser into it. */
export function DatabasesPage() {
  const { t } = useTranslation()
  const app = useApp()
  const apiError = useOptionalApiError()
  const databases = useDatabases()
  const create = useCreateDatabase()
  const switching = useSwitchDatabase()
  const [name, setName] = useState('')
  const [currency, setCurrency] = useState(app.bootstrap.base_currency)
  const [confirm, setConfirm] = useState<PendingDatabaseChange>()

  const rows = databases.data?.databases ?? []
  const active = databases.data?.active ?? 'default'
  const pending = create.isPending || switching.isPending
  const failure = apiError(databases.error)
  const canCreate = validName(name) && !pending
  const displayName = (value: string) => (value === 'default' ? t('databases.defaultName') : value)
  const confirmPending = create.isPending || switching.isPending
  const confirmError = apiError(create.error) ?? apiError(switching.error)

  const openConfirm = (change: PendingDatabaseChange) => {
    create.reset()
    switching.reset()
    setConfirm(change)
  }

  const closeConfirm = (open: boolean) => {
    if (open) {
      return
    }

    if (!pending) {
      create.reset()
      switching.reset()
      setConfirm(undefined)
    }
  }

  const confirmChange = (password: string) => {
    if (confirm === undefined) {
      return
    }

    if (confirm.kind === 'switch') {
      switching.mutate(
        { name: confirm.name, password },
        {
          onSuccess: () => {
            setConfirm(undefined)
            window.location.assign('/dashboard')
          },
        },
      )

      return
    }

    create.mutate(
      { name: confirm.name, base_currency: confirm.currency, password },
      {
        onSuccess: () => {
          setName('')
          switching.mutate(
            { name: confirm.name, password },
            {
              onSuccess: () => {
                setConfirm(undefined)
                window.location.assign('/dashboard')
              },
            },
          )
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader
        items={[{ label: t('manage.crumb'), to: '/manage' }, { label: t('databases.crumb') }]}
        title={t('databases.title')}
        subtitle={t('databases.subtitle')}
      />

      {failure === undefined ? null : (
        <Text as="p" tone="caption" className="text-danger" role="alert">
          {failure}
        </Text>
      )}

      {confirm === undefined ? null : (
        <DatabasePasswordDialog
          open
          description={
            confirm.kind === 'switch'
              ? t('databases.confirm.switchBody', { name: displayName(confirm.name) })
              : t('databases.confirm.createBody', {
                  name: confirm.name,
                  currency: confirm.currency,
                })
          }
          submitLabel={
            confirm.kind === 'create'
              ? t('databases.confirm.createSubmit')
              : t('databases.confirm.switchSubmit')
          }
          pending={confirmPending}
          error={confirmError}
          onOpenChange={closeConfirm}
          onConfirm={confirmChange}
        />
      )}

      <Panel pad="md" gap="4">
        <div className="flex items-start gap-3">
          <span className="border-border bg-surface-sunken text-text-muted flex size-9 shrink-0 items-center justify-center rounded-lg border">
            <Database className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 space-y-1">
            <Text as="h2" tone="title" className="text-lg">
              {t('databases.list.title')}
            </Text>
            <Text as="p" tone="caption" className="text-text-muted">
              {t('databases.list.note')}
            </Text>
          </div>
        </div>

        {databases.isPending ? (
          <Text as="p" tone="muted">
            {t('databases.list.loading')}
          </Text>
        ) : (
          <ul className="border-border divide-border divide-y rounded-lg border">
            {rows.map((row) => {
              const rowName = row.name ?? ''
              const isActive = rowName === active
              const busy = switching.isPending && switching.variables?.name === rowName

              return (
                <li
                  key={rowName}
                  className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-3"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="border-border bg-surface-sunken size-2.5 shrink-0 rounded-full border" />
                    <Text as="span" tone="body" className="truncate font-medium">
                      {rowName === 'default' ? t('databases.defaultName') : rowName}
                    </Text>
                    {isActive ? (
                      <span className="border-accent/50 bg-accent/10 text-accent shrink-0 rounded-full border px-2 py-0.5 text-[0.625rem] tracking-[0.12em] uppercase">
                        {t('databases.list.current')}
                      </span>
                    ) : null}
                  </div>
                  {isActive ? null : (
                    <Button
                      size="sm"
                      tone="quiet"
                      loading={busy}
                      disabled={pending}
                      onClick={() => {
                        openConfirm({ kind: 'switch', name: rowName })
                      }}
                    >
                      {busy ? t('databases.list.switching') : t('databases.list.switch')}
                    </Button>
                  )}
                </li>
              )
            })}
          </ul>
        )}
      </Panel>

      <Panel pad="md" gap="4">
        <div className="flex items-start gap-3">
          <span className="border-border bg-surface-sunken text-text-muted flex size-9 shrink-0 items-center justify-center rounded-lg border">
            <Plus className="size-4" aria-hidden="true" strokeWidth={1.75} />
          </span>
          <div className="min-w-0 space-y-1">
            <Text as="h2" tone="title" className="text-lg">
              {t('databases.create.title')}
            </Text>
            <Text as="p" tone="caption" className="text-text-muted">
              {t('databases.create.body')}
            </Text>
          </div>
        </div>

        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()

            if (!canCreate) {
              return
            }

            openConfirm({ kind: 'create', name: name.trim().toLowerCase(), currency })
          }}
        >
          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
            <Field label={t('databases.create.name')}>
              <TextInput
                name="database-name"
                autoComplete="off"
                spellCheck={false}
                value={name}
                placeholder={t('databases.create.namePlaceholder')}
                onChange={(event) => {
                  setName(event.target.value.toLowerCase())
                }}
              />
            </Field>
            <Field label={t('databases.create.currency')}>
              <SelectInput
                value={currency}
                options={app.bootstrap.currencies.map((code) => ({ value: code, label: code }))}
                placeholder={t('databases.create.currency')}
                aria-label={t('databases.create.currency')}
                onChange={setCurrency}
              />
            </Field>
          </div>

          <Text as="p" tone="caption" className="text-text-faint">
            {t('databases.create.nameHint')}
          </Text>

          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={!canCreate}>
              {t('databases.create.submit')}
            </Button>
          </div>
        </form>
      </Panel>
    </div>
  )
}
