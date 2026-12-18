import { FileText } from 'lucide-react'
import type { ReactNode, RefObject } from 'react'
import { useTranslation } from 'react-i18next'

import { Text } from '@/shared/ui/primitives/text'
import { formatBytes } from '@/shared/lib/text'

/**
 * The live lens: the video plate, and the hairline frame a scanner needs to aim with. It is a
 * primitive because what the camera *shows* is not a design decision a screen should re-take — the
 * stream itself comes from `useCamera`, so the panel keeps the behaviour and this keeps the glass.
 */
export function CameraPlate({ video }: { video: RefObject<HTMLVideoElement | null> }) {
  const { t } = useTranslation()

  return (
    <>
      <video
        ref={video}
        playsInline
        muted
        autoPlay
        aria-label={t('common.cameraView')}
        className="absolute inset-0 size-full object-cover"
      />
      <span
        aria-hidden="true"
        className="border-text/30 pointer-events-none absolute inset-5 rounded border"
      />
    </>
  )
}

/**
 * The document that was chosen, filling the plate: a photograph by itself, and anything else as the
 * card a file deserves — its name and its size, which is all a person can check before sending.
 */
export function ShotPlate({ file, preview }: { file: File; preview: string }) {
  const { t } = useTranslation()

  return (
    <div className="bg-surface-sunken absolute inset-0">
      {file.type.startsWith('image/') ? (
        <img src={preview} alt={t('common.chosenImage')} className="size-full object-contain" />
      ) : (
        <div className="flex size-full flex-col items-center justify-center gap-3 px-8 text-center">
          <FileText className="text-text-faint size-10" aria-hidden="true" strokeWidth={1.5} />
          <Text as="p" tone="body" className="text-text max-w-full truncate">
            {file.name}
          </Text>
          <Text as="p" tone="caption" className="text-text-muted">
            {formatBytes(file.size)}
          </Text>
        </div>
      )}
    </div>
  )
}

/** The words a stage says to itself while the lens is not on yet. */
export function PlateNotice({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-8 text-center">
      {children}
    </div>
  )
}
