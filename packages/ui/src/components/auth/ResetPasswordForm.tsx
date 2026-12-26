'use client'

import { isValidElement, useId, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import type { I18nText } from '../../i18n/msg'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { Label } from '../../ui/label'
import { cn } from '../../utils'
import { FieldError } from './FieldError'

/** Outcome of `ResetPasswordForm`'s `onSubmit`: an `error` code picks the message. */
export type ResetPasswordFormResult = { success: true } | { success: false; error?: string }

export interface ResetPasswordFormProps {
  /**
   * Saves the new password (the app's API call, closing over the token from
   * the link). Resolve `{ success: false, error }` with an error code to pick
   * the message; a rejection shows the generic, localized error.
   */
  onSubmit: (password: string) => Promise<ResetPasswordFormResult>
  /** Minimum length, shown as a hint and validated. Default: `8`. */
  minLength?: number
  /** Renders a "Back to sign in" link in the form, the success state and next to a token error. */
  signInHref?: string
  /**
   * Messages per error code, e.g. `weakPassword`. Overrides the defaults for
   * `invalidToken` and `expiredToken`; unmapped codes get a generic failure. A
   * value may be a React node, e.g. a message with an action link.
   */
  errorMessages?: Record<string, I18nText | ReactNode>
  /**
   * Error codes meaning the link is dead: the form gives way to the message,
   * a hint to request a new link and the sign-in link.
   * Default: `['invalidToken', 'expiredToken']`.
   */
  tokenErrorCodes?: string[]
  /** Helper text under the new password field (e.g. "Use letters and numbers"). */
  description?: I18nText
  /** Text of the submit button, also while saving. Default: localized "Reset password" / "Saving...". */
  submitLabel?: I18nText
  /**
   * The password rules, before the button, called with what is typed so far (e.g. a checklist).
   * They describe the password field and replace the "minimum N" hint; `minLength` is still
   * validated, so keep it equal to what the rules say. The server has the last word.
   */
  renderRules?: (state: { password: string; confirm: string }) => ReactNode
  /** Focuses the new password field on mount. */
  autoFocus?: boolean
  className?: string
  /** Classes for the error alert, merged over the default (destructive) style. */
  errorClassName?: string
  /** Classes for the submit button (merged with `w-full`). */
  submitClassName?: string
}

const DEFAULT_TOKEN_ERRORS = ['invalidToken', 'expiredToken']

/**
 * ResetPasswordForm - the page a reset link lands on: asks for the new
 * password twice and hands it to `onSubmit`. The pair of `ForgotPasswordForm`.
 *
 * The token stays in the app, which closes over it in `onSubmit`.
 *
 * @example
 * ```tsx
 * <ResetPasswordForm onSubmit={(password) => authApi.resetPassword(token, password)} signInHref="/sign-in" />
 * ```
 */
export function ResetPasswordForm({
  onSubmit,
  minLength = 8,
  signInHref,
  errorMessages,
  tokenErrorCodes = DEFAULT_TOKEN_ERRORS,
  description,
  submitLabel,
  renderRules,
  autoFocus,
  className,
  errorClassName,
  submitClassName,
}: ResetPasswordFormProps) {
  const t = useTelamonjsT()
  const text = useText()
  const id = useId()
  const [done, setDone] = useState(false)
  const [error, setError] = useState<{ code?: string; message: ReactNode } | null>(null)

  const schema = useMemo(
    () =>
      z
        .object({
          password: z
            .string()
            .min(1, t('validation.required'))
            .min(minLength, t('validation.passwordTooShort', { min: minLength })),
          confirm: z.string().min(1, t('validation.required')),
        })
        .refine((v) => v.password === v.confirm, { path: ['confirm'], message: t('validation.passwordMismatch') }),
    [t, minLength]
  )

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ password: string; confirm: string }>({
    resolver: zodResolver(schema),
    defaultValues: { password: '', confirm: '' },
  })

  const [password = '', confirm = ''] = useWatch({ control, name: ['password', 'confirm'], disabled: !renderRules })

  const messageFor = (code: string | undefined): ReactNode => {
    const custom = code && errorMessages?.[code]
    if (isValidElement(custom)) return custom
    if (custom) return text(custom as I18nText)
    if (code === 'invalidToken') return t('auth.resetInvalidToken')
    if (code === 'expiredToken') return t('auth.resetExpiredToken')
    return t('auth.resetError')
  }

  const submit = handleSubmit(async ({ password }) => {
    setError(null)
    try {
      const res = await onSubmit(password)
      if (res.success) setDone(true)
      else setError({ code: res.error, message: messageFor(res.error) })
    } catch {
      setError({ message: t('auth.resetError') })
    }
  })

  const backLink = signInHref && (
    <p className='text-center text-sm'>
      <Link href={signInHref} className='text-muted-foreground hover:text-foreground hover:underline'>
        {t('auth.backToSignIn')}
      </Link>
    </p>
  )

  if (done) {
    return (
      <div className={cn('space-y-4 text-center', className)}>
        <p role='status' className='text-sm'>
          {t('auth.resetSuccess')}
        </p>
        {backLink}
      </div>
    )
  }

  if (error?.code && tokenErrorCodes.includes(error.code)) {
    return (
      <div className={cn('space-y-4', className)}>
        <div role='alert' className={cn('rounded-md bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-400', errorClassName)}>
          <p>{error.message}</p>
          <p>{t('auth.resetRequestNewLink')}</p>
        </div>
        {backLink}
      </div>
    )
  }

  const passwordId = `${id}-password`
  const confirmId = `${id}-confirm`

  return (
    <form onSubmit={submit} noValidate className={cn('space-y-4', className)}>
      {error && (
        <div role='alert' className={cn('rounded-md bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-400', errorClassName)}>
          {error.message}
        </div>
      )}

      <div className='space-y-2'>
        <Label htmlFor={passwordId}>{t('auth.newPasswordLabel')}</Label>
        <Input
          id={passwordId}
          type='password'
          autoComplete='new-password'
          minLength={minLength}
          // opt-in: a page whose only task is this form
          autoFocus={autoFocus}
          disabled={isSubmitting}
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={
            [!renderRules && `${passwordId}-hint`, description && `${passwordId}-description`, renderRules && `${passwordId}-rules`, errors.password && `${passwordId}-error`]
              .filter(Boolean)
              .join(' ')
          }
          {...register('password')}
        />
        {!renderRules && (
          <p id={`${passwordId}-hint`} className='text-sm text-muted-foreground'>
            {t('validation.tooSmallString', { min: minLength })}
          </p>
        )}
        {description && (
          <p id={`${passwordId}-description`} className='text-sm text-muted-foreground'>
            {text(description)}
          </p>
        )}
        <FieldError id={`${passwordId}-error`} message={errors.password?.message} />
      </div>

      <div className='space-y-2'>
        <Label htmlFor={confirmId}>{t('auth.confirmPasswordLabel')}</Label>
        <Input
          id={confirmId}
          type='password'
          autoComplete='new-password'
          disabled={isSubmitting}
          aria-invalid={errors.confirm ? true : undefined}
          aria-describedby={errors.confirm ? `${confirmId}-error` : undefined}
          {...register('confirm')}
        />
        <FieldError id={`${confirmId}-error`} message={errors.confirm?.message} />
      </div>

      {renderRules && <div id={`${passwordId}-rules`}>{renderRules({ password, confirm })}</div>}

      <Button type='submit' className={cn('w-full', submitClassName)} loading={isSubmitting} data-testid='reset-password-submit'>
        {text(submitLabel) ?? (isSubmitting ? t('auth.resetSubmitting') : t('auth.resetSubmit'))}
      </Button>

      {backLink}
    </form>
  )
}
