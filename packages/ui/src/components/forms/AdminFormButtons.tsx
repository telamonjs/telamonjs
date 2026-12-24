'use client'

import { memo, type SyntheticEvent } from 'react'
import { Save, X } from 'lucide-react'
import { Button } from '../../ui/button'
import { cn } from '../../utils'
import { TEST_IDS } from '../../utils/test-ids'
import { useTelamonjsT } from '../../i18n/use-t'

/**
 * AdminFormButtons Props
 *
 * @category Forms
 */
export interface AdminFormButtonsProps {
  /** Whether form submission is pending */
  isPending: boolean
  /** Whether form is valid (passed validation) */
  isValid?: boolean
  /** Whether form has unsaved changes */
  isDirty?: boolean
  /** Form mode (create or edit) */
  mode?: 'create' | 'edit'
  /** Submit button label. Default: 'Salvar' */
  submitLabel?: string
  /** Cancel button label. Default: 'Cancelar' */
  cancelLabel?: string
  /** Cancel button click handler */
  onCancel?: () => void
  /** Hide buttons completely */
  hide?: boolean
  /**
   * Full-screen dialog on a phone: no Cancel (the header's close button does
   * it) and the submit button takes the whole row.
   */
  fullWidth?: boolean
  /** More submit buttons, before the main one */
  extraLabels?: string[]
  /** One of `extraLabels` was pressed */
  onExtraSubmit?: (event: SyntheticEvent, index: number) => void
  /** Which of `extraLabels` is submitting; none is the main button */
  pressed?: number
}

/**
 * AdminFormButtons - Standardized form action buttons (Submit + Cancel)
 *
 * @category Forms
 * @status stable
 *
 * @description
 * Memoized component that renders submit and cancel buttons with consistent
 * styling, loading states, and accessibility attributes.
 *
 * **Features:**
 * - Loading states with spinner
 * - Accessibility (ARIA labels, busy state)
 * - Test IDs for E2E testing
 * - Default cancel behavior (window.history.back)
 * - Customizable labels
 * - Consistent styling
 *
 * @example
 * Basic usage:
 * ```tsx
 * <AdminFormButtons
 *   isPending={isPending}
 *   onCancel={() => router.push('/users')}
 * />
 * ```
 *
 * @example
 * With custom labels:
 * ```tsx
 * <AdminFormButtons
 *   isPending={isPending}
 *   submitLabel="Create User"
 *   cancelLabel="Go Back"
 *   mode="create"
 * />
 * ```
 */
export const AdminFormButtons = memo(function AdminFormButtons({
  isPending,
  submitLabel,
  cancelLabel,
  onCancel,
  hide = false,
  fullWidth = false,
  extraLabels = [],
  onExtraSubmit,
  pressed,
}: AdminFormButtonsProps) {
  const t = useTelamonjsT()

  if (hide) return null

  const handleCancel = onCancel || (() => window.history.back())
  const resolvedSubmitLabel = submitLabel || t('common.save')
  const resolvedCancelLabel = cancelLabel || t('common.cancel')
  // The longer names only over the text they contain: any other label is the name itself
  const submitName = resolvedSubmitLabel === t('common.save') ? t('form.saveForm') : undefined
  const cancelName = resolvedCancelLabel === t('common.cancel') ? t('form.cancelForm') : undefined
  const mainPending = isPending && pressed === undefined
  const row = extraLabels.length
    ? // Phone: equal buttons, on another line when the labels do not fit (as the portal footer)
      cn('flex flex-wrap justify-end gap-2', fullWidth ? 'flex-1 [&>*]:flex-1' : 'ml-auto md:gap-3')
    : fullWidth
      ? 'flex flex-1'
      : 'flex justify-end space-x-3'

  return (
    <div className={row}>
      {!fullWidth && (
        <Button
          type='button'
          variant='outline'
          onClick={handleCancel}
          disabled={isPending}
          className='h-10 px-6 gap-2'
          data-testid={TEST_IDS.FORM.CANCEL}
          aria-label={cancelName}
        >
          <X className='h-4 w-4' />
          {resolvedCancelLabel}
        </Button>
      )}

      {extraLabels.map((label, i) => (
        <Button
          key={i}
          // Not a `submit`: Enter in a field presses the first of those
          type='button'
          variant='outline'
          onClick={e => onExtraSubmit?.(e, i)}
          disabled={isPending}
          loading={isPending && pressed === i}
          className='h-10 px-6 gap-2'
          data-testid={`form-submit-action-${i}`}
        >
          {label}
        </Button>
      ))}

      <Button
        type='submit'
        disabled={isPending}
        loading={mainPending}
        className={fullWidth ? 'h-10 flex-1 gap-2' : 'h-10 px-6 gap-2'}
        data-testid={TEST_IDS.FORM.SUBMIT}
        aria-label={mainPending ? t('form.savingForm') : submitName}
        aria-busy={mainPending}
      >
        {mainPending ? (
          t('common.saving')
        ) : (
          <>
            <Save className='h-4 w-4' />
            {resolvedSubmitLabel}
          </>
        )}
      </Button>
    </div>
  )
})
