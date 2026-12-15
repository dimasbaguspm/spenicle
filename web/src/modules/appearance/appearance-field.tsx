import { Palette, Search } from 'lucide-react'
import { memo, useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { uploadIcon } from '@/api/icons'
import { useDesktop } from '@/components/primitives/breakpoint'
import { Button } from '@/components/primitives/button'
import { Dialog } from '@/components/primitives/dialog'
import { Drawer } from '@/components/primitives/drawer'
import { SegmentGroup } from '@/components/primitives/segment-group'
import { Text } from '@/components/primitives/text'
import { TextInput } from '@/components/primitives/text-input'
import { cn } from '@/lib/cn'

import {
  appearanceMetadata,
  emptyAppearance,
  normalizeHex,
  resolveAppearance,
  type AppearanceEntity,
  type AppearanceValue,
  type ResolvedAppearance,
} from './appearance'
import { AppearanceTile } from './appearance-tile'
import { colorPresets, iconByKey, iconGroups, iconPresets } from './catalog'

const acceptedTypes = new Set(['image/png', 'image/webp', 'image/svg+xml', 'image/gif'])
const maxIconBytes = 256 * 1024

type IconTab = 'preset' | 'upload'
type Step = 'icon' | 'color'

/**
 * The appearance editor shared by accounts, categories and payees: preset icons, a local file
 * upload, curated colors or any `#RRGGBB`, with one live preview of the row it will wear. The
 * desktop dialog puts both panels side by side; a phone gets a bottom sheet that walks through
 * icon then color without nesting a scroll area inside another one.
 */
export function AppearanceField({
  value,
  onChange,
  name,
  entity,
  kind,
  seed,
}: {
  value: AppearanceValue
  onChange: (next: AppearanceValue) => void
  name: string
  entity: AppearanceEntity
  kind?: string | undefined
  seed: string
}) {
  const { t } = useTranslation()
  const desktop = useDesktop()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<Step>('icon')
  const [draft, setDraft] = useState<AppearanceValue>(value)
  const [tab, setTab] = useState<IconTab>('preset')
  const [query, setQuery] = useState('')
  const [hexText, setHexText] = useState(value.color)
  const [file, setFile] = useState<File>()
  const [filePreview, setFilePreview] = useState('')
  const [fileError, setFileError] = useState<string>()
  const [uploading, setUploading] = useState(false)
  const colorFrame = useRef<number | undefined>(undefined)
  const pendingColor = useRef<string | undefined>(undefined)

  useEffect(
    () => () => {
      if (filePreview !== '') {
        URL.revokeObjectURL(filePreview)
      }
    },
    [filePreview],
  )

  useEffect(
    () => () => {
      if (colorFrame.current !== undefined) {
        cancelAnimationFrame(colorFrame.current)
      }
    },
    [],
  )

  const preview = resolveAppearance(appearanceMetadata(draft), {
    entity,
    kind,
    seed: seed === '' ? name || 'new' : seed,
  })
  const hex = normalizeHex(hexText)
  const hexInvalid = hexText.trim() !== '' && hex === undefined
  const currentHex = hex ?? preview.color
  const shownName = name.trim() === '' ? t('appearance.unnamed') : name.trim()

  const cancelColorFrame = useCallback(() => {
    if (colorFrame.current !== undefined) {
      cancelAnimationFrame(colorFrame.current)
      colorFrame.current = undefined
    }

    pendingColor.current = undefined
  }, [])

  const openDialog = useCallback(
    (next: boolean) => {
      if (next) {
        cancelColorFrame()
        setDraft(value)
        setHexText(value.color)
        setStep('icon')
        setTab(value.iconHash === '' ? 'preset' : 'upload')
        setQuery('')
        setFile(undefined)
        setFilePreview('')
        setFileError(undefined)
        setUploading(false)
      }

      setOpen(next)
    },
    [cancelColorFrame, value],
  )

  const commitColor = useCallback((raw: string) => {
    setHexText(raw)
    const normalized = normalizeHex(raw) ?? ''
    setDraft((current) =>
      current.color === normalized ? current : { ...current, color: normalized },
    )
  }, [])

  const queueNativeColor = useCallback((raw: string) => {
    const normalized = normalizeHex(raw) ?? ''
    pendingColor.current = normalized
    if (colorFrame.current !== undefined) {
      return
    }

    colorFrame.current = requestAnimationFrame(() => {
      colorFrame.current = undefined
      const next = pendingColor.current
      if (next === undefined) {
        return
      }

      setHexText(next)
      setDraft((current) => (current.color === next ? current : { ...current, color: next }))
    })
  }, [])

  const pickFile = useCallback(
    (picked: File | undefined) => {
      if (filePreview !== '') {
        URL.revokeObjectURL(filePreview)
      }

      setFile(undefined)
      setFilePreview('')
      setFileError(undefined)

      if (picked === undefined) {
        return
      }

      const byExtension = /\.(png|webp|svg|gif)$/i.test(picked.name)
      if (!acceptedTypes.has(picked.type) && !byExtension) {
        setFileError(t('appearance.uploadTypes'))
        return
      }

      if (picked.size > maxIconBytes) {
        setFileError(t('appearance.uploadSize'))
        return
      }

      setFile(picked)
      setFilePreview(URL.createObjectURL(picked))
      setTab('upload')
    },
    [filePreview, t],
  )

  const pickIcon = useCallback((key: string) => {
    setDraft((current) => ({ ...current, icon: key, iconHash: '' }))
  }, [])

  const apply = async () => {
    let next = draft

    if (tab === 'upload' && file !== undefined) {
      setUploading(true)
      setFileError(undefined)

      try {
        const asset = await uploadIcon(file)
        next = { ...draft, icon: '', iconHash: asset.hash }
      } catch {
        setFileError(t('appearance.uploadFailed'))
        setUploading(false)

        return
      }
    }

    const color = normalizeHex(hexText) ?? ''
    next = { ...next, color }
    onChange(next)
    setUploading(false)
    setOpen(false)
  }

  const reset = () => {
    cancelColorFrame()
    setDraft(emptyAppearance)
    setHexText('')
    setStep('icon')
    setTab('preset')
    setQuery('')
    setFile(undefined)
    setFilePreview('')
    setFileError(undefined)
  }

  const iconPicker = (
    <IconPicker
      icon={draft.icon}
      iconHash={draft.iconHash}
      tab={tab}
      query={query}
      file={file}
      fileError={fileError}
      showHeading={desktop}
      onTab={setTab}
      onQuery={setQuery}
      onPickIcon={pickIcon}
      onPickFile={pickFile}
    />
  )

  const colorPicker = (
    <ColorPicker
      hexText={hexText}
      currentHex={currentHex}
      invalid={hexInvalid}
      showHeading={desktop}
      onHexText={commitColor}
      onPreset={commitColor}
      onNativeColor={queueNativeColor}
    />
  )

  const previewCard = (
    <PreviewCard
      preview={preview}
      name={shownName}
      iconSrc={filePreview === '' ? undefined : filePreview}
    />
  )

  const resetButton = (
    <Button tone="ghost" size="sm" onClick={reset}>
      {t('appearance.useDefault')}
    </Button>
  )

  const applyButton = (
    <Button
      size="sm"
      loading={uploading}
      disabled={hexInvalid}
      onClick={() => {
        void apply()
      }}
    >
      {t('appearance.apply')}
    </Button>
  )

  return (
    <>
      <div className="border-border bg-surface-sunken/40 flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <AppearanceTile value={preview} name={shownName} size="lg" />
          <div className="min-w-0">
            <Text as="p" tone="section">
              {t('appearance.title')}
            </Text>
            <Text as="p" tone="caption" className="text-text-muted mt-1">
              {t(`appearance.hint.${entity}`)}
            </Text>
          </div>
        </div>

        <Button tone="quiet" size="sm" leadingIcon={Palette} onClick={() => openDialog(true)}>
          {t('appearance.change')}
        </Button>
      </div>

      {desktop ? (
        <Dialog
          open={open}
          onOpenChange={openDialog}
          title={t('appearance.dialogTitle')}
          description={t('appearance.dialogBody')}
          trigger={<span className="hidden" />}
          size="lg"
          footer={
            <>
              {resetButton}
              {applyButton}
            </>
          }
        >
          <div className="grid grid-cols-[minmax(0,1fr)_18rem] gap-6">
            <div className="min-w-0">{iconPicker}</div>
            <aside className="space-y-5">
              {previewCard}
              {colorPicker}
            </aside>
          </div>
        </Dialog>
      ) : (
        <Drawer
          open={open}
          onOpenChange={openDialog}
          label={t('appearance.dialogTitle')}
          side="bottom"
          closeOnContentClick={false}
          trigger={<span className="hidden" />}
        >
          <div className="flex flex-col gap-4">
            <Text as="p" tone="muted" className="text-sm">
              {t('appearance.dialogBody')}
            </Text>
            {previewCard}
            {step === 'icon' ? iconPicker : colorPicker}
            <div className="border-border sticky bottom-0 z-10 mt-1 flex items-center justify-between gap-2 border-t bg-surface pt-3 pb-1">
              {resetButton}
              <div className="flex items-center gap-2">
                {step === 'color' ? (
                  <Button
                    tone="quiet"
                    size="sm"
                    onClick={() => {
                      setStep('icon')
                    }}
                  >
                    {t('common.back')}
                  </Button>
                ) : null}
                {step === 'icon' ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setStep('color')
                    }}
                  >
                    {t('appearance.next')}
                  </Button>
                ) : (
                  applyButton
                )}
              </div>
            </div>
          </div>
        </Drawer>
      )}
    </>
  )
}

/**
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
  showHeading,
  onTab,
  onQuery,
  onPickIcon,
  onPickFile,
}: {
  icon: string
  iconHash: string
  tab: IconTab
  query: string
  file?: File | undefined
  fileError?: string | undefined
  showHeading: boolean
  onTab: (next: IconTab) => void
  onQuery: (next: string) => void
  onPickIcon: (key: string) => void
  onPickFile: (picked: File | undefined) => void
}) {
  const { t } = useTranslation()
  const needle = query.trim().toLowerCase()
  const filtered = iconPresets.filter((preset) => {
    if (needle === '') {
      return true
    }

    return (
      preset.key.includes(needle) ||
      String(t(`appearance.icons.${preset.key}` as never))
        .toLowerCase()
        .includes(needle)
    )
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
          onTab(next === 'upload' ? 'upload' : 'preset')
        }}
        options={[
          { value: 'preset', label: t('appearance.presets') },
          { value: 'upload', label: t('appearance.uploadTab') },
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
                          <preset.Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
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
      ) : (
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
      )}
    </div>
  )
})

function ColorPicker({
  hexText,
  currentHex,
  invalid,
  showHeading,
  onHexText,
  onPreset,
  onNativeColor,
}: {
  hexText: string
  currentHex: string
  invalid: boolean
  showHeading: boolean
  onHexText: (raw: string) => void
  onPreset: (hex: string) => void
  onNativeColor: (raw: string) => void
}) {
  const { t } = useTranslation()
  const selectedHex = normalizeHex(hexText)

  return (
    <div className="space-y-2">
      {showHeading ? (
        <Text as="p" tone="section">
          {t('appearance.colorLabel')}
        </Text>
      ) : null}
      <div className="flex flex-wrap gap-1.5">
        {colorPresets.map((preset) => {
          const selected = selectedHex === preset.hex
          const label = t(`appearance.colors.${preset.key}` as never)

          return (
            <button
              key={preset.key}
              type="button"
              aria-label={label}
              aria-pressed={selected}
              title={label}
              style={{ backgroundColor: preset.hex }}
              className={cn(
                'focus-visible:ring-accent/50 size-7 rounded-full border-2 transition-transform focus-visible:ring-2 focus-visible:outline-none',
                selected
                  ? 'scale-110 border-[var(--color-text)]'
                  : 'border-transparent hover:scale-105',
              )}
              onClick={() => {
                onPreset(preset.hex)
              }}
            />
          )
        })}
      </div>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        <input
          type="color"
          aria-label={t('appearance.customColor')}
          value={normalizeHex(currentHex) ?? '#C7A252'}
          className="border-border bg-transparent h-10 w-12 cursor-pointer rounded-md border p-1"
          onChange={(event) => {
            onNativeColor(event.target.value)
          }}
        />
        <TextInput
          aria-label={t('appearance.hexLabel')}
          placeholder="#B23A3F"
          size="sm"
          value={hexText}
          className="h-10 w-28 font-mono"
          onChange={(event) => {
            onHexText(event.target.value)
          }}
        />
        <Text as="p" tone="caption" className="text-text-faint">
          {invalid ? t('appearance.invalidHex') : t('appearance.hexHint')}
        </Text>
      </div>
    </div>
  )
}

function PreviewCard({
  preview,
  name,
  iconSrc,
}: {
  preview: ResolvedAppearance
  name: string
  iconSrc?: string | undefined
}) {
  const { t } = useTranslation()

  return (
    <div className="border-border bg-surface-sunken/40 flex items-center gap-3 rounded-lg border p-3">
      <AppearanceTile value={preview} name={name} size="lg" iconSrc={iconSrc} />
      <div className="min-w-0">
        <Text as="p" tone="body" className="truncate font-medium">
          {name}
        </Text>
        <Text as="p" tone="caption" className="text-text-faint">
          {t('appearance.previewHint')}
        </Text>
      </div>
    </div>
  )
}

/** Read a preset's icon so a caller can render it outside the picker if it needs to. */
export function presetIcon(key: string) {
  return iconByKey.get(key)?.Icon
}
