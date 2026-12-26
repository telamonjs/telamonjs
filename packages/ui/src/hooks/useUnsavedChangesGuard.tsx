'use client'

import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { ConfirmActionDialog } from '../components/dialog/confirm-action-dialog'
import { useTelamonjsT } from '../i18n/use-t'
import { DialogParamsContext, hold, tabParams } from './leave-guard'

export interface UseUnsavedChangesGuardOptions {
  /**
   * Also asks before the page is left with unsaved changes: a link or a `router.push` to another
   * page, the browser's Back, and closing or reloading the tab (there the browser asks, in its own
   * words). Default: `false`.
   */
  page?: boolean
  /**
   * With `page`: query params whose change takes the form off the screen on the same page (`['tab']`
   * for a form inside a tab). Changes of the other params never ask.
   */
  params?: readonly string[]
}

export interface UseUnsavedChangesGuardReturn {
  /** Update the dirty flag (e.g. wire to `AdminForm`'s `onDirtyChange`). */
  setDirty: (dirty: boolean) => void
  /**
   * Run `action` immediately when clean; when dirty, opens the discard-changes
   * confirmation and only runs `action` if the user confirms.
   */
  guard: (action: () => void) => void
  /** Clear the dirty flag without running any pending action. */
  reset: () => void
  /** The confirmation — render it once, anywhere in the tree. */
  dialog: ReactNode
}

/** @internal */
export interface DialogGuard extends UseUnsavedChangesGuardReturn {
  /** For `DialogDirtyContext`: the dialog is dirty while any of the marks is on */
  mark: (id: string, dirty: boolean) => void
}

/** @internal */
export interface OpenDialogGuard extends DialogGuard {
  /** For `DialogParamsContext`: the params that keep this dialog, and those around it, open */
  params: readonly string[]
}

const NO_PARAMS: readonly string[] = []
/** The mark of `setDirty` */
const OWN = 'own'

/**
 * useUnsavedChangesGuard - Confirms discarding unsaved changes before an
 * exit action (close dialog, switch section/tab) runs.
 *
 * The dirty flag lives in a `useRef` (not state) so tracking it does not
 * trigger re-renders on every keystroke — only `guard()`'s decision to open
 * the confirmation dialog does.
 *
 * @example
 * ```tsx
 * const guard = useUnsavedChangesGuard()
 *
 * <EditForm onDirtyChange={guard.setDirty} cancelAction={() => guard.guard(handleClose)} ... />
 * {guard.dialog}
 * ```
 *
 * @example
 * A form that is the page: leaving it asks too
 * ```tsx
 * const guard = useUnsavedChangesGuard({ page: true })
 *
 * <AdminForm onDirtyChange={guard.setDirty} onSuccess={() => router.push('/orders')} ... />
 * {guard.dialog}
 * ```
 *
 * @category Hooks
 */
export function useUnsavedChangesGuard({
  page = false,
  params = NO_PARAMS,
}: UseUnsavedChangesGuardOptions = {}): UseUnsavedChangesGuardReturn {
  const dialogParams = useContext(DialogParamsContext)
  return useGuard(page ? () => [...dialogParams, ...params] : null)
}

/**
 * The guard of the library's dialogs: leaving the page asks, and so does what closes the dialog
 * (its `urlParam`) or changes the tab under it. Render the dialog in a `DialogGuardScope`.
 * @internal
 */
export function useDialogGuard(urlParam?: string): OpenDialogGuard {
  const outer = useContext(DialogParamsContext)
  const params = useMemo(() => (urlParam ? [...outer, urlParam] : outer), [outer, urlParam])
  return { ...useGuard(() => [...params, ...tabParams()]), params }
}

/** `params`: null to leave the exits of the page alone */
function useGuard(params: (() => readonly string[]) | null): DialogGuard {
  const t = useTelamonjsT()
  const marks = useRef(new Set<string>())
  const letGo = useRef<(() => void) | null>(null)
  const paramsRef = useRef(params)
  useEffect(() => {
    paramsRef.current = params
  })
  const [open, setOpen] = useState(false)
  const pendingActionRef = useRef<(() => void) | null>(null)

  const ask = useCallback((action: () => void) => {
    pendingActionRef.current = action
    setOpen(true)
  }, [])

  const reset = useCallback(() => {
    marks.current.clear()
    letGo.current?.()
    letGo.current = null
  }, [])
  useEffect(() => reset, [reset])

  const mark = useCallback(
    (id: string, dirty: boolean) => {
      if (!dirty) {
        marks.current.delete(id)
        if (marks.current.size > 0) return
        reset()
        const pending = pendingActionRef.current
        if (id === OWN || !pending) return
        // An app form that saves and navigates in one go: the question came before its `false`
        pendingActionRef.current = null
        setOpen(false)
        return pending()
      }
      marks.current.add(id)
      if (paramsRef.current && !letGo.current) {
        letGo.current = hold({
          from: new URL(window.location.href),
          params: () => paramsRef.current?.() ?? [],
          ask,
          release: reset,
        })
      }
    },
    [ask, reset]
  )
  const setDirty = useCallback((dirty: boolean) => mark(OWN, dirty), [mark])

  const guard = useCallback(
    (action: () => void) => {
      if (marks.current.size > 0) ask(action)
      else action()
    },
    [ask]
  )

  const handleConfirm = useCallback(() => {
    const action = pendingActionRef.current
    pendingActionRef.current = null
    reset()
    setOpen(false)
    action?.()
  }, [reset])

  const handleCancel = useCallback(() => {
    pendingActionRef.current = null
    setOpen(false)
  }, [])

  const dialog = (
    <ConfirmActionDialog
      open={open}
      onOpenChange={next => {
        if (!next) handleCancel()
      }}
      title={t('form.unsavedChanges.title')}
      description={t('form.unsavedChanges.description')}
      cancelText={t('form.unsavedChanges.stay')}
      confirmText={t('form.unsavedChanges.leave')}
      variant='destructive'
      onConfirm={handleConfirm}
    />
  )

  return { setDirty, guard, reset, dialog, mark }
}
