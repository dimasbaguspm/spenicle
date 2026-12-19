import { useTranslation } from 'react-i18next'

import { Anchor, RefAnchor } from '@/shared/ui/primitives/anchor'
import { List, ListItem } from '@/shared/ui/primitives/list'
import { Text } from '@/shared/ui/primitives/text'
import { shortRef } from '@/shared/lib/ref'

import type { ActivityRow } from '../model/activity'

/**
 * The whole journal in one list, newest first: when, who, what, and a link to the thing itself.
 * Nothing is grouped and nothing is hidden — an operator reading this is looking for one line.
 */
export function ActivityList({ rows }: { rows: readonly ActivityRow[] }) {
  const { t } = useTranslation()

  return (
    <>
      <div className="text-text-faint border-border hidden items-center gap-3 border-t px-6 py-2.5 text-[0.5625rem] tracking-[0.16em] uppercase sm:flex">
        <span className="w-36 shrink-0">{t('settings.activity.columns.when')}</span>
        <span className="min-w-0 flex-1">{t('settings.activity.columns.what')}</span>
        <span className="w-24 shrink-0 text-right">{t('settings.activity.columns.who')}</span>
      </div>

      <List>
        {rows.map((row) => (
          <ListItem
            key={row.ref}
            className="border-border/70 flex items-baseline gap-3 border-t px-4 py-3 text-sm first:border-t-0 sm:grid sm:grid-cols-[9rem_minmax(0,1fr)_6rem] sm:px-6"
          >
            <Text as="span" tone="figure" className="text-text-faint hidden text-xs sm:block">
              {row.when}
            </Text>

            <span className="min-w-0 space-y-0.5">
              <span className="text-text block truncate">{row.headline}</span>
              {row.targetRef === undefined && row.plainTo === undefined ? null : (
                <span className="block">
                  {row.targetRef === undefined ? (
                    row.plainTo === undefined ? null : (
                      <Anchor to={row.plainTo}>{t('settings.activity.openPage')}</Anchor>
                    )
                  ) : row.to !== undefined ? (
                    <RefAnchor to={row.to} value={row.targetRef} />
                  ) : row.plainTo !== undefined ? (
                    <Anchor to={row.plainTo} title={row.targetRef}>
                      {shortRef(row.targetRef)}
                    </Anchor>
                  ) : (
                    <Text as="span" tone="code" title={row.targetRef}>
                      {shortRef(row.targetRef)}
                    </Text>
                  )}
                </span>
              )}
              <Text as="span" tone="caption" className="text-text-faint block sm:hidden">
                {row.when}
              </Text>
            </span>

            <Text as="span" tone="caption" className="text-text-muted shrink-0 text-right">
              {row.actor}
            </Text>
          </ListItem>
        ))}
      </List>
    </>
  )
}
