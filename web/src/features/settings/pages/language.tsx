import { PageHeader } from '@/shared/ui/primitives/page-header'
import { Panel } from '@/shared/ui/primitives/panel'
import { LanguagePicker } from '../components/language-picker'
import { useLanguageCopy } from '../copy'

/** The language this browser uses, on its own settings screen beside the palette. */
export function LanguagePage() {
  const copy = useLanguageCopy()

  return (
    <div className="space-y-6">
      <PageHeader {...copy} />

      <Panel>
        <div className="px-5 py-5 sm:px-6">
          <LanguagePicker />
        </div>
      </Panel>
    </div>
  )
}
