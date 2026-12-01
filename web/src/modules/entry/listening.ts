import { useEffect, useState } from 'react'

/**
 * The microphone as bars: a real level meter, flat when the room is quiet. It is the stage's
 * visualization, not a control. The panel decides what a tap means.
 *
 * `active` owns the whole lifecycle: false releases the input and flattens the bars, true opens it
 * again. Nothing is recorded: the analyser has no destination, so no sample is kept. A meter that
 * animated on its own would claim the room is talking when it is not, so silence draws the floor.
 */
export function useVoiceMeter(active: boolean, bars = 26): number[] {
  const [levels, setLevels] = useState<number[]>(() => quiet(bars))

  useEffect(() => {
    if (!active) {
      return
    }

    const stopped = { current: false }

    let stream: MediaStream | undefined
    let context: AudioContext | undefined
    let frame = 0

    // until the stream answers, and if it never does, the bars hold the floor: the screen says
    // "open, nothing heard yet" and never pretends otherwise
    let measure = (): number[] => quiet(bars)

    const draw = () => {
      if (stopped.current) {
        return
      }

      setLevels(measure())
      frame = requestAnimationFrame(draw)
    }

    frame = requestAnimationFrame(draw)

    void (async () => {
      try {
        if (navigator.mediaDevices === undefined) {
          return
        }

        const media = await navigator.mediaDevices.getUserMedia({ audio: true })

        if (stopped.current) {
          media.getTracks().forEach((track) => {
            track.stop()
          })

          return
        }

        stream = media
        context = new AudioContext()

        const analyser = context.createAnalyser()
        analyser.fftSize = 512
        analyser.smoothingTimeConstant = 0.6
        context.createMediaStreamSource(media).connect(analyser)

        const bins = new Uint8Array(analyser.frequencyBinCount)

        measure = () => {
          analyser.getByteFrequencyData(bins)

          return bucket(bins, bars)
        }
      } catch {
        /* no microphone: the floor stands, and the panel says why */
      }
    })()

    return () => {
      stopped.current = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => {
        track.stop()
      })
      void context?.close()
    }
  }, [active, bars])

  return active ? levels : quiet(bars)
}

/** The floor a silent room draws: one short bar, so a live meter never looks broken. */
const quiet = (bars: number): number[] => Array.from({ length: bars }, () => 0.04)

/** The spectrum, folded into a few bars: low frequencies on the left, high on the right. */
function bucket(bins: Uint8Array, bars: number): number[] {
  const per = Math.max(1, Math.floor(bins.length / bars))

  return Array.from({ length: bars }, (_, index) => {
    let total = 0

    for (let bin = index * per; bin < (index + 1) * per; bin++) {
      total += bins[bin] ?? 0
    }

    return Math.max(0.04, Math.min(1, total / per / 190))
  })
}
