import { useEffect, useState } from 'react'

/** The floor a silent room draws: one short bar, so a live meter never looks broken. */
const FLOOR = 0.04

/** How fast a bar falls: a peak that lingers is a meter that lies about the room. */
const DECAY = 0.72

/**
 * One `AudioContext` for the page. A phone caps how many a page may open, and a context per session
 * is how a second attempt at saying something goes silent. It is created on the first tap, because
 * that is the only moment a browser lets audio start.
 */
let shared: AudioContext | undefined

/**
 * The gesture hook. A context born outside a tap starts suspended on every mobile browser, and a
 * suspended context hands an analyser zeros forever — a meter that is drawn, connected and deaf.
 * Call this from the handler that opens the microphone, before any await.
 */
export function unlockAudio(): AudioContext | undefined {
  if (typeof window === 'undefined') {
    return undefined
  }

  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext

  if (Ctor === undefined) {
    return undefined
  }

  shared ??= new Ctor()

  if (shared.state === 'suspended') {
    void shared.resume().catch(() => {
      /* a browser that refuses to resume keeps the floor: the words do not depend on the meter */
    })
  }

  return shared
}

/**
 * The microphone as bars: a real level meter, flat when the room is quiet. It is the stage's
 * visualization, not a control — the panel says what a tap means, and the recognition itself runs
 * beside this, never through it.
 *
 * `active` owns the whole lifecycle: false releases the input and flattens the bars, true opens it
 * again. Nothing is recorded: the analyser has no destination, so no sample is kept. A meter that
 * animated on its own would claim the room is talking when it is not, so silence draws the floor.
 *
 * The stream is opened here and not shared with the recogniser, because a phone will not give the
 * same microphone to two readers at once; a device that refuses shows up as a recogniser failure
 * and the session drops this reader for the rest of its run instead of the other way round.
 */
export function useVoiceMeter(active: boolean, bars = 26): number[] {
  const [levels, setLevels] = useState<number[]>(() => floor(bars))

  useEffect(() => {
    if (!active) {
      return
    }

    const stopped = { current: false }

    let stream: MediaStream | undefined
    let analyser: AnalyserNode | undefined
    let frame = 0
    let tick = 0
    let drawn = floor(bars)
    let bins: Uint8Array<ArrayBuffer> | undefined

    // until the stream answers, and if it never does, the bars hold the floor: the screen says
    // "open, nothing heard yet" and never pretends otherwise
    let measure = (previous: number[]): number[] => previous.map(() => FLOOR)

    const draw = () => {
      if (stopped.current) {
        return
      }

      frame = requestAnimationFrame(draw)
      tick += 1

      if (analyser === undefined || bins === undefined) {
        return
      }

      // twenty frames a second is a meter a person reads; sixty is a phone re-rendering twenty-six
      // spans it already drew, and the difference is battery, not information
      if (tick % 3 !== 0) {
        return
      }

      analyser.getByteTimeDomainData(bins)

      const next = measure(drawn)
      const moved = next.some((level, index) => Math.abs(level - (drawn[index] ?? FLOOR)) > 0.02)

      drawn = next

      if (moved) {
        setLevels(next)
      }
    }

    void (async () => {
      try {
        if (navigator.mediaDevices === undefined) {
          return
        }

        const context = unlockAudio()

        if (context === undefined) {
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

        const node = context.createAnalyser()
        node.fftSize = 1024
        node.smoothingTimeConstant = 0.7
        context.createMediaStreamSource(media).connect(node)

        analyser = node
        bins = new Uint8Array(node.fftSize)

        // a voice is energy in the room, not a curve in the spectrum: the waveform is where a level
        // lives, and it costs one pass over the buffer
        measure = () =>
          barsFrom(bins ?? new Uint8Array(0), bars).map((level, index) =>
            Math.max(level, (drawn[index] ?? FLOOR) * DECAY, FLOOR),
          )

        frame = requestAnimationFrame(draw)
      } catch {
        /* no microphone: the floor stands, and the session says why */
      }
    })()

    return () => {
      stopped.current = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach((track) => {
        track.stop()
      })
    }
  }, [active, bars])

  return active ? levels : floor(bars)
}

/** The floor a silent room draws, as its own array so an idle meter never re-renders its children. */
export function floor(bars: number): number[] {
  return Array.from({ length: bars }, () => FLOOR)
}

/**
 * How loud the room is, from one frame of the waveform: the root mean square of the samples around
 * their midpoint. `0.04` is the floor, and speech lands between a third and the top of the range,
 * so the bars move for a voice and stand still for a fan.
 */
export function levelOf(samples: Uint8Array): number {
  if (samples.length === 0) {
    return FLOOR
  }

  let total = 0

  for (const sample of samples) {
    const offset = (sample - 128) / 128
    total += offset * offset
  }

  const rms = Math.sqrt(total / samples.length)

  return Math.min(1, Math.max(FLOOR, rms * 4))
}

/**
 * The waveform folded into bars, left to right, so the meter reads as one shape rather than as
 * twenty-six meters: each bar is the loudest moment in its slice of the frame.
 */
export function barsFrom(samples: Uint8Array, bars: number): number[] {
  const per = Math.max(1, Math.floor(samples.length / bars))

  return Array.from({ length: bars }, (_, index) => {
    const start = index * per

    return levelOf(samples.subarray(start, Math.min(samples.length, start + per)))
  })
}
