import { Archive, ArchiveRestore } from 'lucide-react'

import { Button } from '@/components/primitives/button'

/**
 * Archiving is the one closing action an entity has: nothing is deleted, the row stops being offered
 * to new entries, and the journal records who archived it. The same button brings it back.
 */
export function ArchiveToggle({
  archived,
  pending,
  onToggle,
}: {
  archived: boolean
  pending: boolean
  onToggle: () => void
}) {
  return (
    <Button tone="ghost" size="sm" loading={pending} onClick={onToggle}>
      {archived ? (
        <ArchiveRestore className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
      ) : (
        <Archive className="size-3.5" aria-hidden="true" strokeWidth={1.75} />
      )}
      {archived ? 'Restore' : 'Archive'}
    </Button>
  )
}
