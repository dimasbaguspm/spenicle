import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { PalettePicker } from '../components/palette-picker'
import { useAppearanceCopy } from '../copy'

/** The palette this browser uses; language is its own settings page. */
export function AppearancePage() {
  const copy = useAppearanceCopy()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="px-5 py-5 sm:px-6">
          <PalettePicker />
        </div>
      </Panel>
    </div>
  )
}
