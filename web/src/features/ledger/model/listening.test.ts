import { describe, expect, it } from 'vitest'

import { barsFrom, floor, levelOf } from './listening'

/** A frame of the waveform as the analyser hands it over: silence is every sample at 128. */
const frame = (values: number[]): Uint8Array => Uint8Array.from(values)

describe('levelOf', () => {
  it('draws the floor for a silent room', () => {
    expect(levelOf(frame([128, 128, 128, 128]))).toBeCloseTo(0.04, 2)
  })

  it('tops out for a full-scale voice', () => {
    expect(levelOf(frame([0, 255, 0, 255]))).toBe(1)
  })

  it('has nothing to measure in an empty frame', () => {
    expect(levelOf(frame([]))).toBe(0.04)
  })

  it('rises with the room', () => {
    const whisper = levelOf(frame([138, 118, 138, 118]))
    const talking = levelOf(frame([168, 88, 168, 88]))

    expect(whisper).toBeGreaterThan(0.04)
    expect(talking).toBeGreaterThan(whisper)
  })
})

describe('barsFrom', () => {
  it('returns one bar per slice, whatever the frame length', () => {
    expect(barsFrom(frame(Array.from({ length: 99 }, () => 128)), 26)).toHaveLength(26)
    expect(floor(7)).toHaveLength(7)
  })

  it('puts the sound in the slice it came from', () => {
    const quiet = Array.from({ length: 26 }, () => 128)
    const loud = quiet.map((value, index) => (index < 13 ? 118 : value))
    const levels = barsFrom(frame(loud), 26)

    expect(levels[0]).toBeGreaterThan(0.04)
    expect(levels[25]).toBeCloseTo(0.04, 2)
  })
})
