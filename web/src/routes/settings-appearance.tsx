import { PageHeader } from '@/components/primitives/page-header'
import { Panel } from '@/components/primitives/panel'
import { Text } from '@/components/primitives/text'
import { appearanceCopy, ThemePicker } from '@/modules'
import { useTheme } from '@/providers'

/**
 * The one preference this instance stores on the device rather than in the ledger. Two things make
 * it worth a screen: the choice is a palette you look at instead of a word you read, and "match the
 * client" is a decision a person can make once and stop thinking about — so the screen says what is
 * on screen right now, which is the only thing that choice hides.
 */
export function AppearancePage() {
  const { theme, choice } = useTheme()

  return (
    <div className="space-y-6">
      <PageHeader {...appearanceCopy} />

      <Panel>
        <div className="space-y-4 px-5 py-5 sm:px-6">
          <ThemePicker />

          <Text as="p" tone="caption" className="text-text-faint">
            {theme === 'dark' ? 'Dark' : 'Light'} right now,{' '}
            {choice === 'system'
              ? 'because this client asks for it. It follows when the client changes its mind.'
              : 'because you chose it.'}
          </Text>
        </div>
      </Panel>

      <Panel>
        <div className="divide-border divide-y">
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 sm:px-6">
            <Text as="p" tone="section">
              Where the choice lives
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              This browser only, never the ledger: a phone and a desk can disagree, and the choice
              survives a reload without a request.
            </Text>
          </div>
          <div className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-4 sm:px-6">
            <Text as="p" tone="section">
              What it costs
            </Text>
            <Text as="p" tone="muted" className="text-sm">
              Nothing sent to the instance. The palette is a set of tokens, so every screen, figure
              and chart repaints without reloading.
            </Text>
          </div>
        </div>
      </Panel>
    </div>
  )
}
