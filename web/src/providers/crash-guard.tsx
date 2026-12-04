import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { Clipboard } from '@/components/primitives/clipboard'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'

/** What the wall keeps of a crash: a sentence a person can quote and the trace a bug needs. */
type Crash = {
  detail: string
}

type WallState = {
  crash: Crash | null
}

function describe(error: unknown, info?: ErrorInfo): Crash {
  const message = error instanceof Error ? error.message : String(error)
  const stack = error instanceof Error ? (error.stack ?? '') : ''
  const where = info?.componentStack ?? ''

  return { detail: [message, stack, where].filter((part) => part !== '').join('\n\n') }
}

/**
 * The one place a render that throws stops: a screen that falls over takes the shell with it, and
 * without this the browser is left holding an empty page and no way back except a reload whose
 * destination is the same broken screen. The ledger survives either way — a crash here is a
 * component that could not draw a row it was handed, never a write that half happened.
 */
class Wall extends Component<{ children: ReactNode }, WallState> {
  state: WallState = { crash: null }

  static getDerivedStateFromError(error: unknown): WallState {
    return { crash: describe(error) }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    // the wall is what a person reads; the console is what a developer reads, and the same trace
    // oxlint-disable-next-line eslint/no-console -- the trace has to reach the console too
    console.error('screen crashed', error, info.componentStack)
    this.setState({ crash: describe(error, info) })
  }

  render() {
    return this.state.crash === null ? this.props.children : <CrashView crash={this.state.crash} />
  }
}

/** The wall's own screen: what happened in one sentence, the trace to copy, and two ways onward. */
function CrashView({ crash }: { crash: Crash }) {
  const { t } = useTranslation()

  return (
    <div className="bg-surface-sunken text-text grid min-h-dvh place-items-center px-4 py-10">
      <Panel pad="md" gap="4" className="w-full max-w-xl">
        <Text as="h1" tone="display" className="text-2xl leading-tight sm:text-3xl">
          {t('crash.title')}
        </Text>
        <Text as="p" tone="muted" className="leading-relaxed">
          {t('crash.body')}
        </Text>
        <Text
          as="pre"
          tone="code"
          className="border-border bg-surface-sunken max-h-44 overflow-auto rounded border p-3 whitespace-pre-wrap"
        >
          {crash.detail}
        </Text>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={() => {
              window.location.reload()
            }}
          >
            {t('common.reload')}
          </Button>
          <Clipboard value={crash.detail} label={t('crash.copy')} />
          <Button
            tone="quiet"
            onClick={() => {
              window.location.assign('/')
            }}
          >
            {t('crash.escape')}
          </Button>
        </div>
      </Panel>
    </div>
  )
}

export function CrashGuard({ children }: { children: ReactNode }) {
  return <Wall>{children}</Wall>
}
