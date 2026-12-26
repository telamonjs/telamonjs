'use client'

import { AlertTriangle, CheckCircle, HelpCircle, Loader2, Trash2, X } from 'lucide-react'
import { createElement, useId, useState, type MouseEvent, type ReactNode } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../ui/alert-dialog'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../ui/select'
import { Textarea } from '../../ui/textarea'
import { RadioOptions } from '../selectors/RadioField'
import { colSpanClass, gridColsClass } from '../forms/grid-classes'
import { cn } from '../../utils'
import { getColorClasses } from '../../utils/color-presets'
import { resolveIcon, type IconInput } from '../../utils/icon'
import { DIALOG_SIZES } from '../../utils/spacing'
import { useTintedConfirm } from '../../providers/DialogDefaultsProvider'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { isMessageRef, type I18nText } from '../../i18n/msg'
import type { ConfirmDialogInput, ConfirmDialogOption } from '../../types/actions'
import type { ColorPreset } from '../../types/dialog-header'

export interface ConfirmActionDialogProps {
  /** Controlled open state. Omit it (with a `children` trigger) to let the dialog own it */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Element that opens the dialog on click (the trigger, never content: see `body`) */
  children?: ReactNode
  /** Text, `msg()` or JSX. Default: localized "Confirm action" */
  title?: I18nText | ReactNode
  /** Text, `msg()` or JSX */
  description?: I18nText | ReactNode
  /** Line under the title, e.g. the record it is about. Text, `msg()` or JSX */
  subtitle?: I18nText | ReactNode
  /**
   * Icon of a tinted header (icon, title, `subtitle` and a close button), which it turns on: a
   * component or a name (see `setIconResolver`). `null` keeps the plain look under
   * `<DialogDefaultsProvider confirmHeader='tinted'>`, which turns it on for the whole app.
   */
  icon?: IconInput | null
  /** Color of the tinted header. Default: by `variant` (red, green or blue). Never the button's */
  iconColor?: ColorPreset
  /** Free content between the description and the `inputs` (fields, a summary, a warning) */
  body?: ReactNode
  /** Free content between the `inputs` and the buttons */
  bodyAfterInputs?: ReactNode
  /** Note on the footer, beside the buttons (above them on a phone). Text, `msg()` or JSX */
  footerNote?: I18nText | ReactNode
  /** Width, with the names of the other dialogs (`'md'`: 672px). Default: 512px */
  size?: keyof typeof DIALOG_SIZES
  /** Default: localized "Confirm" */
  confirmText?: I18nText
  /** Confirm label while pending. Default: `confirmText` */
  pendingText?: I18nText
  /** Default: localized "Cancel" */
  cancelText?: I18nText
  /** `'destructive'` paints the confirm button red, `'success'` green */
  variant?: 'default' | 'destructive' | 'success'
  /** Disables only the confirm button, e.g. until a confirmation word is typed */
  confirmDisabled?: boolean
  /**
   * Caller-controlled pending state (usually `mutation.isPending`). Passing it,
   * even `false`, hands the lifecycle to the caller: confirming never closes
   * the dialog; close it yourself (`open`/`onOpenChange`) when the action
   * settles. While `true`, both buttons are disabled, the confirm shows a
   * spinner and `pendingText`, and the dialog cannot be dismissed.
   */
  pending?: boolean
  /**
   * Fields asked before confirming; `required`, `minLength`, `maxLength`,
   * `min`/`max` and `validate` block the confirm while they fail
   */
  inputs?: ConfirmDialogInput[]
  /**
   * Columns of `inputs`, as in a form section (`'2'`); an input takes several with
   * `span`. One column on a phone. Default: one
   */
  grid?: string
  /**
   * Keep the confirm disabled while any input fails, each failing field
   * showing its message live (muted until edited), so the reason is always
   * visible. Default: the confirm stays enabled and messages show from the
   * first attempt (`minLength`/`maxLength` counts show live in both modes).
   */
  disableUntilValid?: boolean
  /**
   * Runs on confirm with the `inputs` values (`{}` without inputs). Without
   * `pending`, the dialog stays open, buttons disabled, while the returned
   * promise is pending; it closes when it resolves, and stays open showing
   * the error message when it rejects. Resolve `false` to stay open without a
   * message (an error you already reported, e.g. in a toast). With `pending`,
   * a rejection still shows its message, but nothing closes the dialog.
   */
  onConfirm: (values: Record<string, string>) => unknown
  /**
   * What the library's own confirmations add.
   * @internal
   */
  library?: {
    /** Deletes something: a trash can, when the app turned the tinted header on */
    deletes?: boolean
    /** Test id of the confirm button */
    confirmTestId?: string
    /** The confirm button of the plain look, as it was before they came here */
    plainConfirm?: { className?: string; icon?: ReactNode }
  }
}

const VARIANT_HEADER = {
  destructive: { icon: AlertTriangle, color: 'red' },
  success: { icon: CheckCircle, color: 'green' },
  default: { icon: HelpCircle, color: 'blue' },
} as const

const initialValues = (inputs: ConfirmDialogInput[] = []) =>
  Object.fromEntries(inputs.map(i => [i.name, i.defaultValue ?? '']))

const asOption = (o: string | ConfirmDialogOption): ConfirmDialogOption =>
  typeof o === 'string' ? { value: o, label: o } : o

/**
 * `YYYY-MM-DD` as a Date that renders as that same calendar day. The message
 * formatter applies the app's `timeZone`, not the browser's, so neither UTC
 * midnight (`new Date(iso)`) nor local midnight is safe: one of them shows the
 * day before whenever the two zones differ.
 * ponytail: noon UTC holds for every zone from UTC-11 to UTC+11; format with an
 * explicit `timeZone: 'UTC'` if an app ever runs in UTC+12..+14.
 */
const calendarDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}

/** The tinted look's header: the band and the circle of `DialogHeaderContent`, with the title of an alert dialog */
function ConfirmHeader({
  icon,
  color,
  title,
  subtitle,
  closeDisabled,
  onClose,
}: {
  icon: IconInput
  color: ColorPreset
  title: ReactNode
  subtitle: ReactNode
  closeDisabled: boolean
  onClose: () => void
}) {
  const t = useTelamonjsT()
  const colors = getColorClasses(color)
  return (
    <div
      data-slot='confirm-header'
      className={cn('flex shrink-0 items-start gap-3 border-b px-6 py-4 dark:bg-card', colors.bgLight)}
    >
      <div className={cn('shrink-0 rounded-full p-2.5', colors.bg)}>
        {createElement(resolveIcon(icon), { className: cn('h-5 w-5', colors.icon), 'aria-hidden': true })}
      </div>
      <div className='min-w-0 flex-1 self-center break-words'>
        <AlertDialogTitle>{title}</AlertDialogTitle>
        {subtitle}
      </div>
      {/* Not an AlertDialogCancel: that one takes the focus when the dialog opens */}
      <button
        type='button'
        onClick={onClose}
        disabled={closeDisabled}
        aria-label={t('common.close')}
        className='-mr-3 inline-flex h-10 w-10 max-md:h-11 max-md:w-11 shrink-0 items-center justify-center rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-40'
      >
        <X className='h-4 w-4' aria-hidden='true' />
      </button>
    </div>
  )
}

/**
 * ConfirmActionDialog - confirmation for an action, async aware.
 *
 * @category Dialogs
 * @status stable
 *
 * @description
 * The dialog behind `confirmDialog` on row and menu actions, public for any
 * other button. Optional `inputs` (text, password, textarea, select, radio, date) are validated
 * (`required`, `minLength`/`maxLength`, `min`/`max`, `validate`) and handed to
 * `onConfirm`; `disableUntilValid` keeps the confirm off until they pass; `body` adds free
 * content; `icon` turns on a tinted header. Two pending modes: by default the dialog awaits `onConfirm`
 * (spinner, closes on success, shows the error on failure); with a `pending`
 * prop the caller runs the action and closes the dialog itself.
 *
 * @example
 * ```tsx
 * // The dialog awaits the action
 * <ConfirmActionDialog
 *   title='Reject request?'
 *   variant='destructive'
 *   inputs={[{ name: 'reason', label: 'Reason', type: 'textarea', required: true }]}
 *   onConfirm={({ reason }) => requestsApi.reject(id, reason)}
 * >
 *   <Button variant='destructive'>Reject</Button>
 * </ConfirmActionDialog>
 *
 * // The caller runs a mutation and closes on success
 * <ConfirmActionDialog
 *   open={open}
 *   onOpenChange={setOpen}
 *   title={<>Publish <strong>{name}</strong>?</>}
 *   pending={publish.isPending}
 *   pendingText='Publishing...'
 *   onConfirm={() => publish.mutate(undefined, { onSuccess: () => setOpen(false) })}
 * />
 * ```
 */
export function ConfirmActionDialog({
  open: openProp,
  onOpenChange,
  children,
  title,
  description,
  subtitle,
  icon,
  iconColor,
  body,
  bodyAfterInputs,
  footerNote,
  size,
  confirmText,
  pendingText,
  cancelText,
  variant: variantProp,
  confirmDisabled = false,
  pending: pendingProp,
  inputs,
  grid,
  disableUntilValid = false,
  onConfirm,
  library,
}: ConfirmActionDialogProps) {
  const t = useTelamonjsT()
  const text = useText()
  const idPrefix = useId()
  const [innerOpen, setInnerOpen] = useState(false)
  const open = openProp ?? innerOpen
  const [values, setValues] = useState(() => initialValues(inputs))
  // Field errors show from the first confirm attempt on, recomputed live
  const [attempted, setAttempted] = useState(false)
  // Edited fields: with `disableUntilValid` their messages turn from hint to error
  const [touched, setTouched] = useState<Record<string, boolean>>({})
  const [error, setError] = useState<string | null>(null)
  const [innerPending, setInnerPending] = useState(false)
  const callerOwnsPending = pendingProp !== undefined
  const pending = pendingProp ?? innerPending

  // Every opening starts clean (React "adjust state on prop change" pattern)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setValues(initialValues(inputs))
      setAttempted(false)
      setTouched({})
      setError(null)
    }
  }

  // While closing, the exit animation still shows the texts, and a caller that
  // already cleared its state (title undefined) would flash the defaults: keep
  // the last ones seen open. ponytail: a JSX/msg() text is a new object on every
  // parent render, so an open dialog re-renders once more each time; harmless.
  const live = {
    title,
    subtitle,
    description,
    footerNote,
    confirmText,
    pendingText,
    cancelText,
    icon,
    iconColor,
    variant: variantProp,
    library,
  }
  const [kept, setKept] = useState(live)
  if (open && (Object.keys(live) as (keyof typeof live)[]).some(k => kept[k] !== live[k]))
    setKept(live)
  const shown = open ? live : kept

  const node = (value: I18nText | ReactNode): ReactNode =>
    isMessageRef(value) ? text(value) : value

  const tintedApp = useTintedConfirm()
  const tinted = shown.icon === undefined ? tintedApp : shown.icon !== null
  // A row delete of the library comes without a variant: tinted, it is red (band and button)
  const variant = shown.variant ?? (tinted && shown.library?.deletes ? 'destructive' : 'default')
  const look = VARIANT_HEADER[variant]
  const headerIcon =
    shown.icon === undefined && tintedApp
      ? shown.library?.deletes
        ? Trash2
        : look.icon
      : shown.icon

  /** The live count of a `minLength`/`maxLength` field (trimmed value), if it fails */
  const lengthMessage = (input: ConfirmDialogInput): string | undefined => {
    const length = (values[input.name] ?? '').trim().length
    if (input.minLength && length < input.minLength && (length > 0 || input.required))
      return t('validation.charactersMissing', { count: input.minLength - length })
    if (input.maxLength && length > input.maxLength)
      return t('validation.charactersOver', { count: length - input.maxLength })
    return undefined
  }

  const fieldError = (input: ConfirmDialogInput): I18nText | undefined => {
    const value = values[input.name] ?? ''
    const length = lengthMessage(input)
    if (length) return length
    if (input.required && !value.trim()) return t('validation.required')
    if (input.type === 'date' && value) {
      if (input.min && value < input.min)
        return t('validation.tooSmallDate', { min: calendarDate(input.min) })
      if (input.max && value > input.max)
        return t('validation.tooBigDate', { max: calendarDate(input.max) })
    }
    return input.validate?.(value, values)
  }
  const hasInputs = !!inputs?.length
  const invalid = (inputs ?? []).some(input => fieldError(input))

  const setOpen = (next: boolean) => {
    if (openProp === undefined) setInnerOpen(next)
    onOpenChange?.(next)
  }

  const handleOpenChange = (next: boolean) => {
    // A pending action cannot be dismissed (ESC, overlay, Cancel)
    if (!next && pending) return
    setOpen(next)
  }

  const handleConfirm = async (event: MouseEvent) => {
    // AlertDialogAction closes on click; this dialog closes only on success
    event.preventDefault()
    setAttempted(true)
    if (invalid) {
      // The failing field may be scrolled out of sight
      focusField(inputs?.find(input => fieldError(input))?.name)
      return
    }

    setError(null)
    if (!callerOwnsPending) setInnerPending(true)
    try {
      const result = await onConfirm(values)
      if (callerOwnsPending) return
      setInnerPending(false)
      if (result !== false) setOpen(false)
    } catch (err) {
      if (!callerOwnsPending) setInnerPending(false)
      setError(
        err instanceof Error && err.message
          ? err.message
          : t('toast.unknownError')
      )
    }
  }

  const focusField = (name?: string) => {
    const field = document.getElementById(`${idPrefix}-${name}`)
    field?.focus()
    return !!field
  }

  const setValue = (name: string, value: string) => {
    setValues(prev => ({ ...prev, [name]: value }))
    setTouched(prev => (prev[name] ? prev : { ...prev, [name]: true }))
  }

  const plainConfirm = headerIcon ? undefined : shown.library?.plainConfirm
  const heading = node(shown.title) || t('dialog.confirmActionTitle')
  // A description too: Radix announces both, in this order
  const subtitleLine = shown.subtitle && (
    <AlertDialogDescription asChild>
      <div>{node(shown.subtitle)}</div>
    </AlertDialogDescription>
  )
  const descriptionBlock = shown.description && (
    // div, not p: JSX may hold block elements
    <AlertDialogDescription asChild>
      <div>{node(shown.description)}</div>
    </AlertDialogDescription>
  )

  return (
    <AlertDialog open={open} onOpenChange={handleOpenChange}>
      {children && <AlertDialogTrigger asChild>{children}</AlertDialogTrigger>}
      <AlertDialogContent
        className={cn('flex flex-col', headerIcon && 'gap-0 overflow-hidden p-0', size && DIALOG_SIZES[size])}
        // With inputs the first field gets focus, so the reason can be typed
        // right away; without them focus stays on Cancel (Radix default), the
        // safe default for a destructive confirmation.
        onOpenAutoFocus={event => {
          if (focusField(inputs?.[0]?.name)) event.preventDefault()
        }}
      >
        {headerIcon ? (
          <ConfirmHeader
            icon={headerIcon}
            color={shown.iconColor ?? look.color}
            title={heading}
            subtitle={subtitleLine}
            closeDisabled={pending}
            onClose={() => handleOpenChange(false)}
          />
        ) : (
          <AlertDialogHeader>
            <AlertDialogTitle>{heading}</AlertDialogTitle>
            {subtitleLine}
            {descriptionBlock}
          </AlertDialogHeader>
        )}

        {/* The plain look has no box of its own here */}
        <div className={headerIcon ? 'flex min-h-0 flex-col gap-4 overflow-y-auto px-6 py-4 empty:hidden' : 'contents'}>
          {headerIcon && descriptionBlock}
          {(body || hasInputs || bodyAfterInputs) && (
            // Only this part scrolls. -m-1 p-1: room for the focus ring, which the scroll would cut;
            // min-h-16: a long description never squeezes the fields out
            <div className={cn('-m-1 grid gap-4 overflow-y-auto p-1 empty:hidden', hasInputs ? 'min-h-16' : 'min-h-0')}>
              {body}

              {hasInputs && (
                <div className={cn('grid gap-4', grid && gridColsClass(grid))}>
                  {inputs.map(input => {
                    const id = `${idPrefix}-${input.name}`
                    const errorId = `${id}-error`
                    const helpId = `${id}-help`
                    const listId = `${id}-suggestions`
                    const message = fieldError(input)
                    // Error (red, aria-invalid) after an attempt, or once edited with
                    // `disableUntilValid`; before that a muted hint, shown live for
                    // length counts and for every failing field with `disableUntilValid`
                    const asError =
                      !!message && (attempted || (disableUntilValid && !!touched[input.name]))
                    const shown =
                      asError || (!!message && (disableUntilValid || !!lengthMessage(input)))
                    const describedBy =
                      [input.description && helpId, shown && errorId].filter(Boolean).join(' ') ||
                      undefined
                    const placeholder = text(input.placeholder)
                    const common = {
                      id,
                      name: input.name,
                      required: input.required,
                      disabled: pending,
                      placeholder,
                      inputMode: input.inputMode,
                      autoComplete: input.autoComplete,
                      'aria-invalid': asError ? true : undefined,
                      'aria-describedby': describedBy,
                    }
                    return (
                      <div
                        key={input.name}
                        className={cn('grid content-start gap-1.5', input.span && colSpanClass(input.span))}
                      >
                        <Label id={`${id}-label`} htmlFor={input.type === 'radio' ? undefined : id}>
                          {text(input.label)}
                          {input.required && (
                            <span aria-hidden='true' className='text-red-700 dark:text-red-400'>
                              {' *'}
                            </span>
                          )}
                        </Label>
                        {input.type === 'textarea' ? (
                          <Textarea
                            {...common}
                            rows={input.rows}
                            value={values[input.name] ?? ''}
                            onChange={e => setValue(input.name, e.target.value)}
                          />
                        ) : input.type === 'select' ? (
                          <Select
                            value={values[input.name] ?? ''}
                            onValueChange={v => setValue(input.name, v)}
                            disabled={pending}
                          >
                            <SelectTrigger
                              id={id}
                              aria-invalid={common['aria-invalid']}
                              aria-describedby={describedBy}
                            >
                              <SelectValue placeholder={placeholder || t('common.select')} />
                            </SelectTrigger>
                            <SelectContent>
                              {(input.options ?? []).map(asOption).map(option => (
                                <SelectItem key={option.value} value={option.value}>
                                  {text(option.label)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : input.type === 'radio' ? (
                          <RadioOptions
                            id={id}
                            options={(input.options ?? []).map(asOption).map(option => ({
                              value: option.value,
                              label: text(option.label) ?? '',
                            }))}
                            value={values[input.name] ?? ''}
                            onValueChange={v => setValue(input.name, v)}
                            disabled={pending}
                            aria-labelledby={`${id}-label`}
                            aria-required={input.required}
                            aria-invalid={common['aria-invalid']}
                            aria-describedby={describedBy}
                          />
                        ) : input.type === 'date' ? (
                          <Input
                            {...common}
                            type='date'
                            min={input.min}
                            max={input.max}
                            value={values[input.name] ?? ''}
                            onChange={e => setValue(input.name, e.target.value)}
                          />
                        ) : (
                          <>
                            <Input
                              {...common}
                              type={input.type}
                              list={input.suggestions?.length ? listId : undefined}
                              value={values[input.name] ?? ''}
                              onChange={e => setValue(input.name, e.target.value)}
                            />
                            {input.suggestions?.length ? (
                              <datalist id={listId}>
                                {input.suggestions.map(s => (
                                  <option key={s} value={s} />
                                ))}
                              </datalist>
                            ) : null}
                          </>
                        )}
                        {input.description && (
                          <p id={helpId} className='text-xs text-muted-foreground'>
                            {text(input.description)}
                          </p>
                        )}
                        {shown && message && (
                          <p
                            id={errorId}
                            data-state={asError ? 'error' : 'hint'}
                            className={
                              asError ? 'text-sm text-red-700 dark:text-red-400' : 'text-sm text-muted-foreground'
                            }
                          >
                            {text(message)}
                          </p>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {bodyAfterInputs}
            </div>
          )}

          {error && (
            <p
              role='alert'
              data-testid='confirm-action-error'
              className='text-sm text-red-700 dark:text-red-400'
            >
              {error}
            </p>
          )}
        </div>

        <AlertDialogFooter className={cn(headerIcon && 'shrink-0 border-t bg-muted/50 px-6 py-4')}>
          {shown.footerNote && (
            <div className='text-xs text-muted-foreground max-sm:order-last max-sm:mb-2 sm:mr-auto sm:self-center'>
              {node(shown.footerNote)}
            </div>
          )}
          <AlertDialogCancel data-testid='modal-cancel' disabled={pending} className='max-md:h-11'>
            {text(shown.cancelText) || t('common.cancel')}
          </AlertDialogCancel>
          <AlertDialogAction
            data-testid={shown.library?.confirmTestId ?? 'modal-confirm'}
            disabled={pending || confirmDisabled || (disableUntilValid && invalid)}
            aria-busy={pending || undefined}
            className={cn(
              'max-md:h-11',
              plainConfirm?.className ??
                (variant === 'destructive'
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : variant === 'success'
                    ? 'bg-green-700 text-white hover:bg-green-800'
                    : '')
            )}
            onClick={handleConfirm}
          >
            {pending && (
              <Loader2 className='mr-2 h-4 w-4 animate-spin' aria-hidden='true' />
            )}
            {(pending && text(shown.pendingText)) ||
              text(shown.confirmText) ||
              t('common.confirm')}
            {plainConfirm?.icon}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
