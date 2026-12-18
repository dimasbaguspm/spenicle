import { useFontCopy } from '../copy'
import { FontPicker } from '../components/font-picker'
import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'

/** The typography pair this browser uses, separate from palette and language. */
export function FontPage() {
  const copy = useFontCopy()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="px-5 py-5 sm:px-6">
          <FontPicker />
        </div>
      </Panel>
    </div>
  )
}
