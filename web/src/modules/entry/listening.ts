import { useEffect, useState } from 'react'

/**
 * The microphone as bars: a real level meter while the recogniser listens, and a smooth idle
 * animation when the browser refuses a second capture of the same input. It is the stage's
 * visualization, not a control. The panel decides what a tap means.
 *
 * `active` owns the whole lifecycle: false releases the input and flattens the bars, true opens it
 * again. Nothing is recorded: the analyser has no destination, so no sample is kept.
 */
export function useVoiceMeter(active: boolean, bars = 26): number[] {
  const [levels, setLevels] = useState<number[]>(() => quiet(bars))

  useEffect(() => {
    if (!active) {
      return
    }

    const startedAt = performance.now()
    const stopped = { current: false }

    let stream: MediaStream | undefined
    let context: AudioContext | undefined
    let frame = 0

    // until the stream answers, and if it never does, the bars breathe on their own: the screen
    // never looks frozen while a person is talking to it
    let measure = (now: number): number[] => synthetic(now, startedAt, bars)

    const draw = (now: number) => {
      if (stopped.current) {
        return
      }

      setLevels(measure(now))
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
        analyser.smoothingTimeConstant = 0.75
        context.createMediaStreamSource(media).connect(analyser)

        const bins = new Uint8Array(analyser.frequencyBinCount)

        measure = (now) => {
          analyser.getByteFrequencyData(bins)

          const measured = bucket(bins, bars)

          // a live room is never silent: a floor keeps the meter reading as "on", not "broken"
          return measured.some((value) => value > 0.08) ? measured : synthetic(now, startedAt, bars)
        }
      } catch {
        /* no second capture on this device: the idle animation carries the screen */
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

const quiet = (bars: number): number[] => Array.from({ length: bars }, () => 0.06)

/** The spectrum, folded into a few bars: low frequencies on the left, high on the right. */
function bucket(bins: Uint8Array, bars: number): number[] {
  const per = Math.max(1, Math.floor(bins.length / bars))

  return Array.from({ length: bars }, (_, index) => {
    let total = 0

    for (let bin = index * per; bin < (index + 1) * per; bin++) {
      total += bins[bin] ?? 0
    }

    return Math.min(1, total / per / 190)
  })
}

/** A conversation with nobody: smooth, per-bar phases, so it reads as a voice and never repeats. */
function synthetic(now: number, startedAt: number, bars: number): number[] {
  const elapsed = (now - startedAt) / 1000

  return Array.from({ length: bars }, (_, index) => {
    const phase = elapsed * (1.6 + (index % 5) * 0.35) + index * 0.7
    const ripple = Math.sin(phase) * 0.28 + Math.sin(phase * 0.53 + index) * 0.18
    const envelope = 0.5 + 0.5 * Math.sin(elapsed * 0.9 + index * 0.12)

    return Math.max(0.08, Math.min(1, 0.45 + ripple + envelope * 0.22))
  })
}
