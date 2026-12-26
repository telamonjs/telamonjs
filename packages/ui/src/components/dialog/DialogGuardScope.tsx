import type { ReactNode } from 'react'
import { DialogDirtyContext, DialogParamsContext } from '../../hooks/leave-guard'
import type { OpenDialogGuard } from '../../hooks/useUnsavedChangesGuard'

/**
 * What a dialog tells the forms and the dialogs inside it, and its question.
 * @internal
 */
export function DialogGuardScope({ guard, children }: { guard: OpenDialogGuard; children: ReactNode }) {
  return (
    <DialogParamsContext.Provider value={guard.params}>
      <DialogDirtyContext.Provider value={guard.mark}>
        {children}
        {guard.dialog}
      </DialogDirtyContext.Provider>
    </DialogParamsContext.Provider>
  )
}
