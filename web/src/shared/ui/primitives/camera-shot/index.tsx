import { useCallback, useEffect, useRef, useState } from 'react'

/** A camera is a device capability, not a build flag: ask the browser, not the feature list. */
export const cameraSupported = (): boolean =>
  typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia !== undefined

/** What a track admits it can do: the zoom range the lens carries, and whether a tap can focus it. */
type Lens = {
  zoom?: { min: number; max: number; step: number } | undefined
  focus?: boolean
}

const lensOf = (track: MediaStreamTrack | undefined): Lens => {
  if (track === undefined || typeof track.getCapabilities !== 'function') {
    return {}
  }

  // the capability names are the spec's, but the DOM types lag behind the ones a phone reports
  const caps = track.getCapabilities() as unknown as {
    zoom?: { min: number; max: number; step: number }
    focusMode?: string[]
    pointsOfInterest?: unknown
  }

  const focus =
    Array.isArray(caps.focusMode) &&
    caps.focusMode.includes('single-shot') &&
    caps.pointsOfInterest !== undefined

  return { zoom: caps.zoom, focus }
}

/**
 * The rear camera as a stream, and the two things a person can decide about it: which lens, how far
 * in, and where it focuses. The screen draws the controls; this hook owns the device.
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
  const [facing, setFacing] = useState<'environment' | 'user'>('environment')
  const [lens, setLens] = useState<Lens>({})
  const [zoom, setZoom] = useState<number>()
  const [cameras, setCameras] = useState(1)

  const track = useCallback((): MediaStreamTrack | undefined => {
    return stream.current?.getVideoTracks()[0]
  }, [])

  const stop = useCallback(() => {
    stream.current?.getTracks().forEach((each) => {
      each.stop()
    })
    stream.current = null
    setLive(false)
    setZoom(undefined)
    setLens({})
  }, [])

  const start = useCallback(async () => {
    if (stream.current !== null) {
      return
    }

    try {
      stream.current = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: facing } },
        audio: false,
      })

      const opened = lensOf(stream.current.getVideoTracks()[0])
      setLens(opened)

      // 1x is the lens a person means when they point a phone at a receipt. The track's own minimum is
      // the ultra-wide on a phone that exposes three lenses behind one device, so it is not the opening
      // framing — it stays one step down the list, where a thumb can still reach it.
      const opening =
        opened.zoom === undefined
          ? undefined
          : Math.min(Math.max(1, opened.zoom.min), opened.zoom.max)
      setZoom(opening)

      if (opening !== undefined) {
        try {
          await stream.current.getVideoTracks()[0]?.applyConstraints({
            advanced: [{ zoom: opening }] as unknown as MediaTrackConstraintSet[],
          })
        } catch {
          /* a lens that refuses the framing keeps the one it opened with */
        }
      }
      setFailed(false)
      setLive(true)

      // the count decides whether a swap between lenses is worth a button at all
      const devices = await navigator.mediaDevices.enumerateDevices()
      const lenses = devices.filter((device) => device.kind === 'videoinput').length
      setCameras(Math.max(1, lenses))
    } catch {
      setFailed(true)
    }
  }, [facing])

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
      stream.current?.getTracks().forEach((each) => {
        each.stop()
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

  const apply = useCallback(
    async (constraints: MediaTrackConstraints) => {
      const opened = track()

      if (opened === undefined) {
        return
      }

      try {
        await opened.applyConstraints(constraints)
      } catch {
        /* a lens that refuses a constraint is a lens that keeps the one it has */
      }
    },
    [track],
  )

  const setZoomTo = useCallback(
    (value: number) => {
      void apply({ advanced: [{ zoom: value }] as unknown as MediaTrackConstraintSet[] })
      setZoom(value)
    },
    [apply],
  )

  const flip = useCallback(() => {
    stop()
    setFacing((previous) => (previous === 'environment' ? 'user' : 'environment'))
  }, [stop])

  /** A tap on the preview focuses there: the point is normalized, which is what the spec wants. */
  const focusAt = useCallback(
    (x: number, y: number) => {
      if (lens.focus !== true) {
        return
      }

      void apply({
        advanced: [
          {
            pointsOfInterest: [{ x, y }],
            focusMode: 'single-shot',
          },
        ] as unknown as MediaTrackConstraintSet[],
      })
    },
    [apply, lens.focus],
  )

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

  return {
    video,
    live,
    failed,
    start,
    stop,
    capture,
    facing,
    canFlip: cameras > 1,
    flip,
    zoom,
    zoomRange: lens.zoom,
    setZoom: setZoomTo,
    focusable: lens.focus === true,
    focusAt,
    maxZoom: lens.zoom?.max ?? 1,
  }
}
