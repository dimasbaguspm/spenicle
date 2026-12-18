import { Search } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/shared/ui/primitives/button'
import { Field } from '@/shared/ui/primitives/field'
import { SegmentGroup } from '@/shared/ui/primitives/segment-group'
import { Text } from '@/shared/ui/primitives/text'
import { TextInput } from '@/shared/ui/primitives/text-input'
import { cn } from '@/shared/lib/cn'

import { iconGroups, iconPresets } from '../model/catalog'

export type IconTab = 'preset' | 'upload' | 'url'

export /**
 * The icon panel is memoized so dragging the native color picker only repaints the preview and
 * the color controls, not the forty-two preset buttons and their translated labels.
 */
const IconPicker = memo(function IconPicker({
  icon,
  iconHash,
  tab,
  query,
  file,
  fileError,
  url,
  urlError,
  urlBusy,
  urlFetched,
  showHeading,
  onTab,
  onQuery,
  onPickIcon,
  onPickFile,
  onUrl,
  onFetchUrl,
}: {
  icon: string
  iconHash: string
  tab: IconTab
  query: string
  file?: File | undefined
  fileError?: string | undefined
  url: string
  urlError?: string | undefined
  urlBusy: boolean
  urlFetched: boolean
  showHeading: boolean
  onTab: (next: IconTab) => void
  onQuery: (next: string) => void
  onPickIcon: (key: string) => void
  onPickFile: (picked: File | undefined) => void
  onUrl: (next: string) => void
  onFetchUrl: () => Promise<string | undefined>
}) {
  const { t } = useTranslation()
  const needle = query.trim().toLowerCase()
  const filtered = iconPresets.filter((preset) => {
    if (needle === '') {
      return true
    }

    return [preset.key, String(t(`appearance.icons.${preset.key}` as never)), preset.keywords ?? '']
      .join(' ')
      .toLowerCase()
      .includes(needle)
  })

  return (
    <div className="space-y-2">
      {showHeading ? (
        <Text as="p" tone="section">
          {t('appearance.iconLabel')}
        </Text>
      ) : null}
      <SegmentGroup
        block
        value={tab}
        onValueChange={(next) => {
          onTab(next === 'upload' ? 'upload' : next === 'url' ? 'url' : 'preset')
        }}
        options={[
          { value: 'preset', label: t('appearance.presets') },
          { value: 'upload', label: t('appearance.uploadTab') },
          { value: 'url', label: t('appearance.urlTab') },
        ]}
      />

      {tab === 'preset' ? (
        <div className="space-y-2 pt-1">
          <div className="relative">
            <Search
              className="text-text-faint pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
              strokeWidth={1.75}
            />
            <TextInput
              aria-label={t('appearance.searchIcons')}
              placeholder={t('appearance.searchIcons')}
              value={query}
              className="h-10 pr-3 pl-9"
              size="sm"
              onChange={(event) => {
                onQuery(event.target.value)
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-3 pt-1 lg:grid-cols-2">
            {iconGroups.map((group) => {
              const items = filtered.filter((preset) => preset.group === group)
              if (items.length === 0) {
                return null
              }

              return (
                <div key={group} className="space-y-1.5">
                  <Text as="p" tone="section" className="px-1 text-[0.5625rem]">
                    {t(`appearance.groups.${group}` as never)}
                  </Text>
                  <div className="flex flex-wrap gap-1">
                    {items.map((preset) => {
                      const selected = iconHash === '' && icon === preset.key
                      const label = t(`appearance.icons.${preset.key}` as never)

                      return (
                        <button
                          key={preset.key}
                          type="button"
                          aria-label={label}
                          aria-pressed={selected}
                          title={label}
                          className={cn(
                            'focus-visible:ring-accent/50 flex size-10 shrink-0 items-center justify-center rounded-md border transition-colors focus-visible:ring-2 focus-visible:outline-none',
                            selected
                              ? 'border-accent bg-accent/10 text-accent'
                              : 'border-border text-text-muted hover:border-border-strong hover:text-text',
                          )}
                          onClick={() => {
                            onPickIcon(preset.key)
                          }}
                        >
                          {preset.src === undefined ? (
                            preset.Icon === undefined ? null : (
                              <preset.Icon
                                className="size-4"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                            )
                          ) : (
                            <img
                              src={preset.src}
                              alt=""
                              loading="lazy"
                              className="size-6 object-contain"
                            />
                          )}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )
            })}
            {filtered.length === 0 ? (
              <Text as="p" tone="caption" className="text-text-faint px-1 py-4 text-center">
                {t('common.nothingFound')}
              </Text>
            ) : null}
          </div>
        </div>
      ) : tab === 'upload' ? (
        <div className="space-y-2 pt-1">
          <label className="border-border bg-surface-sunken/40 hover:border-border-strong flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors">
            <input
              type="file"
              accept="image/png,image/webp,image/svg+xml,image/gif"
              className="sr-only"
              onChange={(event) => {
                onPickFile(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <Text as="span" tone="body" className="font-medium">
              {file === undefined ? t('appearance.pickFile') : file.name}
            </Text>
            <Text as="span" tone="caption" className="text-text-faint">
              {t('appearance.uploadHint')}
            </Text>
          </label>

          {fileError === undefined ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {fileError}
            </Text>
          )}
        </div>
      ) : null}
      {tab === 'url' ? (
        <div className="space-y-2 pt-1">
          <Field label={t('appearance.urlLabel')}>
            <TextInput
              value={url}
              placeholder={t('appearance.urlPlaceholder')}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              onChange={(event) => {
                onUrl(event.target.value)
              }}
            />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              tone="quiet"
              size="sm"
              loading={urlBusy}
              disabled={url.trim() === ''}
              onClick={() => {
                void onFetchUrl()
              }}
            >
              {t('appearance.urlFetch')}
            </Button>
            {urlFetched ? (
              <Text as="p" tone="caption" className="text-text-muted">
                {t('appearance.urlFetched')}
              </Text>
            ) : null}
          </div>
          <Text as="p" tone="caption" className="text-text-faint">
            {t('appearance.urlHint')}
          </Text>
          {urlError === undefined ? null : (
            <Text as="p" tone="caption" className="text-danger" role="alert">
              {urlError}
            </Text>
          )}
        </div>
      ) : null}
    </div>
  )
})
