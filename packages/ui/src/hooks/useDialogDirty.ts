'use client'

import { useContext, useId, useLayoutEffect } from 'react'
import { DialogDirtyContext } from './leave-guard'

/**
 * Says to the nearest dialog of the library that a form of your own inside it holds unsaved changes:
 * a section of `ViewPortalDialog`, `renderContent` of `ViewDialog`, a field of the create and edit
 * dialogs. While `dirty`, whatever would lose them (X, Esc, "Close", another section or record, a
 * link, Back, closing the tab) asks "discard changes?" first.
 *
 * Several components may call it: the dialog asks while any of them is dirty. Pass `false` once
 * saved; leaving the screen clears it too. Outside a dialog it does nothing: there it is
 * `useUnsavedChangesGuard({ page: true })`.
 *
 * @example
 * ```tsx
 * function Notes({ saved }: { saved: string }) {
 *   const [text, setText] = useState(saved)
 *   useDialogDirty(text !== saved)
 *   return <Textarea value={text} onChange={e => setText(e.target.value)} />
 * }
 * ```
 *
 * @category Hooks
 */
export function useDialogDirty(dirty: boolean): void {
  const mark = useContext(DialogDirtyContext)
  const id = useId()
  // Before the paint: a question that a save has just answered never shows
  useLayoutEffect(() => {
    if (!mark || !dirty) return
    const on = () => mark(id, true)
    on()
    // After "Discard" the mark is gone and `dirty` may still be true: typing again brings it back
    document.addEventListener('input', on, true)
    return () => {
      document.removeEventListener('input', on, true)
      mark(id, false)
    }
  }, [mark, id, dirty])
}
