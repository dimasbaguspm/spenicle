import { useTranslation } from 'react-i18next'

import { Panel, PanelHead } from '@/shared/ui/primitives/panel'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { cn } from '@/shared/lib/cn'

import type { Outcome, PresetGroup } from '../model/presets'

/**
 * The starter catalogue as the wizard shows it: four words first, then one plate per group with a
 * ticked pill per preset. Creating is the route's job; this file only says what happened to each.
 */
export function PresetPicker({
  groups,
  chosen,
  outcomes,
  onToggle,
}: {
  groups: readonly PresetGroup[]
  chosen: ReadonlySet<string>
  outcomes: Readonly<Record<string, Outcome>>
  onToggle: (name: string) => void
}) {
  const { t } = useTranslation()

  const cards = [
    { word: t('welcome.account'), says: t('welcome.accountSays') },
    { word: t('welcome.category'), says: t('welcome.categorySays') },
    { word: t('welcome.payee'), says: t('welcome.payeeSays') },
    { word: t('welcome.entry'), says: t('welcome.entrySays') },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => (
          <Panel key={card.word}>
            <div className="space-y-1 p-4 sm:p-5">
              <Text as="p" tone="caption" decoration="uppercase" className="text-text-faint">
                {card.word}
              </Text>
              <Text as="p" tone="body" className="text-sm">
                {card.says}
              </Text>
            </div>
          </Panel>
        ))}
      </div>

      {groups.map((group) => (
        <Panel key={group.key}>
          <div className="p-4 sm:p-6">
            <PanelHead eyebrow={t(group.hintKey)} title={t(group.titleKey)} />
            <List className="mt-3 flex flex-wrap gap-2">
              {group.rows.map((preset) => {
                const outcome = outcomes[preset.name]

                return (
                  <ListItem key={preset.name}>
                    <button
                      type="button"
                      aria-pressed={chosen.has(preset.name)}
                      onClick={() => {
                        onToggle(preset.name)
                      }}
                      className={cn(
                        'flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors',
                        chosen.has(preset.name)
                          ? 'border-accent text-text'
                          : 'border-border text-text-muted hover:bg-surface-raised/60',
                      )}
                    >
                      <span>{preset.name}</span>
                      {outcome === undefined || outcome === 'pending' ? null : (
                        <Text as="span" tone="caption" className="text-text-faint">
                          {outcome === 'created'
                            ? t('welcome.added')
                            : outcome === 'existed'
                              ? t('welcome.existed')
                              : t('welcome.failed')}
                        </Text>
                      )}
                    </button>
                  </ListItem>
                )
              })}
            </List>
          </div>
        </Panel>
      ))}
    </div>
  )
}
