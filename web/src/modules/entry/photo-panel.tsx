import { FolderOpen, RotateCcw, Send, SwitchCamera } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/primitives/button'
import { cameraSupported, useCamera } from '@/components/primitives/camera-shot'
import { CameraPlate, PlateNotice, ShotPlate } from '@/components/primitives/camera-shot/plates'
import { FileUpload } from '@/components/primitives/file-upload'
import { Text } from '@/components/primitives/text'
import { cn } from '@/lib/cn'
import { formatBytes } from '@/lib/text'

import {
  IntakeStage,
  StageCluster,
  StageControls,
  StageRound,
  StageShutter,
  StageSwap,
} from './intake-stage'

const chip =
  'bg-ink-950/70 rounded-full border border-white/25 px-2.5 py-1 text-[0.625rem] tracking-[0.12em] text-white/70 uppercase'

/**
 * The phone as a scanner: the lens fills the screen, one shutter in the middle of the bottom row and
 * one way out to the files at its right. The file button takes anything — a receipt photo, a bank's
 * PDF, a spreadsheet a bank calls a statement — because the intake stores the bytes and reads nothing
 * until a person does, so a format it has never seen is still evidence.
 *
 * A camera is asked for, never assumed: a desktop with no lens gets the same screen with the same
 * file button, and a refused permission is one sentence instead of a dead plate.
 */
export function PhotoPanel({
  maxBytes,
  extractionEnabled,
  onSwap,
  onSend,
}: {
  /** the upload ceiling the API published, so an oversized file is refused before it is sent */
  maxBytes: number
  extractionEnabled: boolean
  onSwap: () => void
  onSend: (file: File) => void
}) {
  const { t } = useTranslation()
  const [shot, setShot] = useState<File>()
  const [preview, setPreview] = useState('')
  const canShoot = cameraSupported()

  const take = useCallback((file: File) => {
    setPreview((previous) => {
      if (previous !== '') {
        URL.revokeObjectURL(previous)
      }

      return URL.createObjectURL(file)
    })
    setShot(file)
  }, [])

  const discard = useCallback(() => {
    setPreview((previous) => {
      if (previous !== '') {
        URL.revokeObjectURL(previous)
      }

      return ''
    })
    setShot(undefined)
  }, [])

  const camera = useCamera(take, shot === undefined && canShoot)
  const oversized = shot !== undefined && maxBytes > 0 && shot.size > maxBytes

  // a phone's rear lens carries a zoom range, not a ladder: the steps are derived from what it
  // reports, so 1x/2x/3x are offered only when the lens actually has them
  const steps = zoomSteps(camera.zoomRange?.min ?? 1, camera.zoomRange?.max ?? 1)
  const factor = camera.zoom === undefined ? 1 : Math.round(camera.zoom * 10) / 10
  const next =
    steps.length === 0
      ? 1
      : (steps[(steps.indexOf(closest(steps, factor)) + 1) % steps.length] ?? steps[0] ?? 1)

  const [focusRing, setFocusRing] = useState<{ x: number; y: number } | null>(null)

  useEffect(() => {
    return () => {
      if (preview !== '') {
        URL.revokeObjectURL(preview)
      }
    }
  }, [preview])

  return (
    <IntakeStage>
      {shot === undefined ? (
        <>
          <CameraPlate video={camera.video} />
          {camera.live ? (
            <>
              <Button
                onClick={(event) => {
                  const box = event.currentTarget.getBoundingClientRect()
                  const point = {
                    x: (event.clientX - box.left) / box.width,
                    y: (event.clientY - box.top) / box.height,
                  }

                  setFocusRing(point)
                  camera.focusAt(point.x, point.y)
                  setTimeout(() => {
                    setFocusRing(null)
                  }, 700)
                }}
                className="absolute inset-0 z-0 h-full w-full rounded-none border-0 bg-transparent p-0 hover:bg-transparent"
              >
                <Text as="span" className="sr-only">
                  {t('entry.photo.focusHere')}
                </Text>
              </Button>

              {focusRing === null ? null : (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute z-0 size-16 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 animate-ping"
                  style={{
                    left: `${String(focusRing.x * 100)}%`,
                    top: `${String(focusRing.y * 100)}%`,
                  }}
                />
              )}

              <div className="absolute top-1/2 right-3 z-10 flex -translate-y-1/2 flex-col gap-2">
                {camera.canFlip ? (
                  <StageRound
                    label={t('entry.photo.switchCamera')}
                    Icon={SwitchCamera}
                    onClick={camera.flip}
                  />
                ) : null}

                {steps.length === 0 ? null : (
                  <Button
                    aria-label={t('entry.photo.zoomTo', { step: next })}
                    onClick={() => {
                      camera.setZoom(next)
                    }}
                    className="size-12 rounded-full border border-white/25 bg-white/10 p-0 text-[0.75rem] font-medium text-white/90 hover:bg-white/20"
                  >
                    {factor}×
                  </Button>
                )}
              </div>
            </>
          ) : null}
          {camera.live ? null : (
            <PlateNotice>
              <Text as="p" tone="body" className="text-sm text-white/80">
                {!canShoot
                  ? t('entry.photo.noCamera')
                  : camera.failed
                    ? t('entry.photo.cameraFailed')
                    : t('entry.photo.opening')}
              </Text>
              {canShoot && camera.failed ? (
                <StageRound
                  label={t('entry.photo.tryAgain')}
                  Icon={RotateCcw}
                  onClick={() => {
                    void camera.start()
                  }}
                />
              ) : null}
            </PlateNotice>
          )}
        </>
      ) : (
        <ShotPlate file={shot} preview={preview} />
      )}

      <div className="from-ink-950/85 pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start justify-between gap-3 bg-gradient-to-b to-transparent px-4 pt-4 pb-10">
        <div className="pointer-events-auto">
          <StageSwap onClick={onSwap} />
        </div>

        {oversized ? (
          <Text
            as="span"
            tone="caption"
            className={cn(chip, 'border-cherry-400/50 text-cherry-200')}
          >
            {t('entry.photo.oversized', { size: formatBytes(maxBytes) })}
          </Text>
        ) : extractionEnabled ? null : (
          <Text as="span" tone="caption" className={chip}>
            {t('entry.photo.typedByHand')}
          </Text>
        )}
      </div>

      <StageControls>
        <span aria-hidden="true" />

        {shot === undefined ? (
          <StageShutter
            label={t('entry.photo.takePhoto')}
            caption={t('entry.photo.take')}
            disabled={!camera.live}
            onClick={camera.capture}
          />
        ) : (
          <StageCluster caption={t('entry.photo.send')} align="center">
            <StageRound
              label={t('entry.photo.sendReceipt')}
              Icon={Send}
              size="lg"
              tone="accent"
              disabled={oversized}
              onClick={() => {
                onSend(shot)
              }}
            />
          </StageCluster>
        )}

        {shot === undefined ? (
          <StageCluster caption={t('entry.photo.browse')}>
            <FileUpload
              onFilesChange={(files) => {
                const file = files[0]

                if (file !== undefined) {
                  take(file)
                }
              }}
              trigger={<StageRound label={t('entry.photo.browseFile')} Icon={FolderOpen} />}
            />
          </StageCluster>
        ) : (
          <StageCluster caption={t('entry.photo.retake')}>
            <StageRound label={t('entry.photo.takeAnother')} Icon={RotateCcw} onClick={discard} />
          </StageCluster>
        )}
      </StageControls>
    </IntakeStage>
  )
}

/**
 * The steps a lens offers, in the words a camera app uses: 1x, 2x, 3x, or whatever it reports. A range
 * that starts below 1x is a phone with an ultra-wide behind the same device, and it is offered as the
 * step before 1x — never as the framing the camera opens on.
 */
function zoomSteps(min: number, max: number): number[] {
  if (!Number.isFinite(max) || max <= 1) {
    return []
  }

  const wide = Number.isFinite(min) && min > 0 && min < 1 ? [Math.round(min * 10) / 10] : []
  const steps = [1, 2, 3].filter((step) => step <= max)

  return [...wide, ...(steps.length === 0 ? [max] : steps)]
}

/** The step nearest to what the lens is at now, so a cycle always moves. */
function closest(steps: number[], value: number): number {
  return steps.reduce(
    (best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best),
    steps[0] ?? 1,
  )
}
