import { FolderOpen, RotateCcw, Send } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'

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
          {camera.live ? null : (
            <PlateNotice>
              <Text as="p" tone="body" className="text-sm text-white/80">
                {!canShoot
                  ? 'This device has no camera: pick a file instead.'
                  : camera.failed
                    ? 'The camera did not open. Pick a file instead, or try again.'
                    : 'Opening the camera'}
              </Text>
              {canShoot && camera.failed ? (
                <StageRound
                  label="Try the camera again"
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
            over {formatBytes(maxBytes)}
          </Text>
        ) : extractionEnabled ? null : (
          <Text as="span" tone="caption" className={chip}>
            typed by hand
          </Text>
        )}
      </div>

      <StageControls>
        <span aria-hidden="true" />

        {shot === undefined ? (
          <StageShutter
            label="Take the photo"
            caption="Take"
            disabled={!camera.live}
            onClick={camera.capture}
          />
        ) : (
          <StageCluster caption="Send" align="center">
            <StageRound
              label="Send the receipt"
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
          <StageCluster caption="Browse">
            <FileUpload
              onFilesChange={(files) => {
                const file = files[0]

                if (file !== undefined) {
                  take(file)
                }
              }}
              trigger={<StageRound label="Browse for a file" Icon={FolderOpen} />}
            />
          </StageCluster>
        ) : (
          <StageCluster caption="Retake">
            <StageRound label="Take another" Icon={RotateCcw} onClick={discard} />
          </StageCluster>
        )}
      </StageControls>
    </IntakeStage>
  )
}
