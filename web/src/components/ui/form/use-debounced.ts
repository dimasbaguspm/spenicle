import { debounce } from 'radash'
import { useEffect, useRef } from 'react'

/**
 * One debounced tick per settled value. radash owns the timer and its cancel; the ref keeps the
 * callback current without re-creating the timer, and the first value — a form's defaults — never
 * counts as an edit. A pending tick is dropped when the value changes again or the form unmounts,
 * so a save never fires against a form that has already gone.
 */
export function useDebounced<Value>(
  value: Value,
  onTick: (next: Value) => void,
  delay: number,
  enabled = true,
): void {
  const latest = useRef(onTick)
  const primed = useRef(false)

  useEffect(() => {
    latest.current = onTick
  })

  useEffect(() => {
    if (!enabled) {
      return
    }

    if (!primed.current) {
      primed.current = true

      return
    }

    const tick = debounce<[Value]>({ delay }, (next) => {
      latest.current(next)
    })

    tick(value)

    return () => {
      tick.cancel()
    }
  }, [value, delay, enabled])
}
