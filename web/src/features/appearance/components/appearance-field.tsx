import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { uploadIcon } from '../api'
import { useDesktop } from '@/shared/ui/primitives/breakpoint'

import {
  appearanceMetadata,
  emptyAppearance,
  normalizeHex,
  resolveAppearance,
  type AppearanceEntity,
  type AppearanceValue,
} from '../model/appearance'
import { AppearanceDialogs, type AppearanceStep } from './appearance-dialogs'
import { AppearanceSummary } from './appearance-summary'
import { ColorPicker } from './color-picker'
import { IconPicker, type IconTab } from './icon-picker'
import { PreviewCard } from './preview-card'
import { iconFileProblem } from '../model/icon-file'
import { useAppearanceUrl } from '../model/icon-url'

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
  const [step, setStep] = useState<AppearanceStep>('icon')
  const [draft, setDraft] = useState<AppearanceValue>(value)
  const [tab, setTab] = useState<IconTab>('preset')
  const [query, setQuery] = useState('')
  const [hexText, setHexText] = useState(value.color)
  const [file, setFile] = useState<File>()
  const [filePreview, setFilePreview] = useState('')
  const [fileError, setFileError] = useState<string>()
  const [uploading, setUploading] = useState(false)
  const iconUrl = useAppearanceUrl(setDraft)
  const resetIconUrl = iconUrl.reset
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
        resetIconUrl()
      }

      setOpen(next)
    },
    [cancelColorFrame, resetIconUrl, value],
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

      const problem = iconFileProblem(picked)

      if (problem !== undefined) {
        setFileError(t(problem === 'types' ? 'appearance.uploadTypes' : 'appearance.uploadSize'))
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

    if (tab === 'url') {
      setUploading(true)
      const hash = await iconUrl.fetch()
      setUploading(false)

      if (hash === undefined) {
        return
      }

      next = { ...draft, icon: '', iconHash: hash }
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
    resetIconUrl()
  }

  const iconPicker = (
    <IconPicker
      icon={draft.icon}
      iconHash={draft.iconHash}
      tab={tab}
      query={query}
      file={file}
      fileError={fileError}
      url={iconUrl.url}
      urlError={iconUrl.error}
      urlBusy={iconUrl.busy}
      urlFetched={iconUrl.fetched}
      showHeading={desktop}
      onTab={setTab}
      onQuery={setQuery}
      onPickIcon={pickIcon}
      onPickFile={pickFile}
      onUrl={iconUrl.setUrl}
      onFetchUrl={iconUrl.fetch}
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
      iconSrc={tab === 'upload' && filePreview !== '' ? filePreview : undefined}
    />
  )

  return (
    <>
      <AppearanceSummary preview={preview} name={shownName} entity={entity} onChange={openDialog} />

      <AppearanceDialogs
        desktop={desktop}
        open={open}
        onOpenChange={openDialog}
        step={step}
        onStep={setStep}
        iconPicker={iconPicker}
        colorPicker={colorPicker}
        previewCard={previewCard}
        applyDisabled={hexInvalid}
        applyLoading={uploading}
        onReset={reset}
        onApply={() => {
          void apply()
        }}
      />
    </>
  )
}
