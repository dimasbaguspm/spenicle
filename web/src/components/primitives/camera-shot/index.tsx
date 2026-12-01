import { useCallback, useEffect, useRef, useState } from 'react'

/** A camera is a device capability, not a build flag: ask the browser, not the feature list. */
export const cameraSupported = (): boolean =>
  typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia !== undefined

/**
 * The rear camera as a stream, and nothing else. A scanner screen owns its own shutter, its hairline
 * frame and its file button, because where those sit is the screen's problem and not the lens'.
 *
 * `active` is the whole lifecycle: false stops the tracks, true opens them again. A live camera left
 * running is a lens light and a battery drain nobody asked for, and `capture` draws the frame
 * through a canvas, so the bytes that reach the intake are the bytes on screen.
 */
export function useCamera(onFrame: (file: File) => void, active: boolean) {
  const video = useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream | null>(null)
  const [live, setLive] = useState(false)
  const [failed, setFailed] = useState(false)

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((track) => {
      track.stop()
    })
    stream.current = null
    setLive(false)
  }, [])

  const start = useCallback(async () => {
    if (stream.current !== null) {
      return
    }

    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      })
      setFailed(false)
      setLive(true)
    } catch {
      setFailed(true)
    }
  }, [])

  useEffect(() => {
    // the lens is a device and not a render: opening and closing it is this effect's whole job, and
    // the state it sets comes back from the browser's own callbacks
    /* eslint-disable react/set-state-in-effect */
    if (active) {
      void start()
    } else {
      stop()
    }
    /* eslint-enable react/set-state-in-effect */
  }, [active, start, stop])

  useEffect(() => {
    return () => {
      stream.current?.getTracks().forEach((track) => {
        track.stop()
      })
      stream.current = null
    }
  }, [])

  useEffect(() => {
    const element = video.current

    if (!live || element === null) {
      return
    }

    element.srcObject = stream.current
    void element.play().catch(() => {
      /* autoplay is refused until the user interacts; the preview still paints */
    })
  }, [live])

  const capture = useCallback(() => {
    const element = video.current

    if (element === null || element.videoWidth === 0) {
      return
    }

    const canvas = document.createElement('canvas')
    canvas.width = element.videoWidth
    canvas.height = element.videoHeight

    const context = canvas.getContext('2d')

    if (context === null) {
      return
    }

    context.drawImage(element, 0, 0)
    canvas.toBlob(
      (blob) => {
        if (blob === null) {
          return
        }

        onFrame(new File([blob], `receipt-${String(Date.now())}.jpg`, { type: 'image/jpeg' }))
        stop()
      },
      'image/jpeg',
      0.9,
    )
  }, [onFrame, stop])

  return { video, live, failed, start, stop, capture }
}
