import { useEffect, useRef } from 'react'

/** Tells `onDirtyChange` of every change of `dirty`, and `false` when the form leaves the screen. */
export function useDirtyChange(dirty: boolean, onDirtyChange: ((dirty: boolean) => void) | undefined): void {
  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])
  // A form that left the screen has nothing to lose any more
  const latest = useRef(onDirtyChange)
  useEffect(() => {
    latest.current = onDirtyChange
  })
  useEffect(() => () => latest.current?.(false), [])
}
