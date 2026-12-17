import { useEffect, useState } from 'react'

/** A value and the one leaving it: a swap on this stage is a crossfade, never a cut. */
type Swapped = {
  current: { key: string; value: string }
  leaving: { key: string; value: string } | null
}

/**
 * A string that changes with a crossfade: the new one arrives while the old one is still leaving, so
 * nothing is ever replaced between two frames. A change under the same key is written in place
 * instead — dictation grows one sentence, and it must not flash once per token.
 */
export function useCrossfade(key: string, value: string): Swapped {
  const [pair, setPair] = useState<Swapped>(() => ({ current: { key, value }, leaving: null }))

  if (pair.current.key !== key || pair.current.value !== value) {
    setPair(
      pair.current.key === key
        ? { current: { key, value }, leaving: pair.leaving }
        : { current: { key, value }, leaving: pair.current },
    )
  }

  useEffect(() => {
    if (pair.leaving === null) {
      return
    }

    const gone = setTimeout(() => {
      setPair((state) => ({ current: state.current, leaving: null }))
    }, 200)

    return () => {
      clearTimeout(gone)
    }
  }, [pair.leaving])

  return pair
}
