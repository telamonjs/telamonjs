'use client'

import { isValidElement, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { signIn } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { REGEXP_ONLY_DIGITS } from 'input-otp'
import { Eye, EyeOff } from 'lucide-react'
import { useTelamonjsT, useText } from '../../i18n/use-t'
import { isMessageRef, type I18nText } from '../../i18n/msg'
import { Button } from '../../ui/button'
import { Input } from '../../ui/input'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '../../ui/input-otp'
import { Label } from '../../ui/label'
import { cn } from '../../utils'
import { FieldError } from './FieldError'

/** Path + query + hash of `url` when it stays on this origin, else null (no open redirect). */
function sameOriginPath(url: string | null | undefined): string | null {
  if (!url) return null
  try {
    const parsed = new URL(url, window.location.origin)
    // A path that normalizes to '//host' ('/.//host', '/a/..//host', 'https://app//host')
    // passes the origin check here but reads as protocol-relative in router.push.
    return parsed.origin === window.location.origin && !parsed.pathname.startsWith('//')
      ? parsed.pathname + parsed.search + parsed.hash
      : null
  } catch {
    return null
  }
}

export interface SignInFormValues {
  /** What the user typed in the identifier field, after `normalizeIdentifier`. */
  identifier: string
  password: string
  /**
   * On the second-factor step, the code under `secondFactor.fieldName`
   * (default `'code'`) or the recovery code under its own key.
   */
  [secondFactorField: string]: string
}

/** Outcome of a sign-in attempt; next-auth's `SignInResponse` already fits. */
export type SignInFormResult = { error?: string | null; code?: string | null } | void

/** A second-factor step, entered when sign-in fails with the error `code`. */
export interface SignInFormSecondFactor {
  /** Error code (a `CredentialsSignin` subclass's `code`) meaning "ask for the code". */
  code: string
  /**
   * Error code meaning "wrong code": shows `errorMessage` and stays on the code step, as
   * does `code` again. Any other error goes back to the password with its message.
   */
  invalidCode?: string
  /** Key the code is sent under, next to the identifier and password. Default: `'code'`. */
  fieldName?: string
  /**
   * How many digits the code has (6 for TOTP): one box per digit, sent by itself on
   * the last one. Only for a code of digits. Default: one text field, sent by the button.
   */
  codeLength?: number
  /**
   * Offers "use a recovery code", sent under `fieldName` (default `'recoveryCode'`).
   * `errorMessage` is for a wrong one (default: `errorMessages[invalidCode]`, else localized).
   */
  recovery?: boolean | { fieldName?: string; errorMessage?: I18nText }
  /** Heading of the step. Default: none. */
  title?: I18nText
  /** Label of the code input. Default: localized "Verification code". */
  label?: I18nText
  /** Helper text under the code input. Default: localized "Enter the code from your authenticator app." */
  description?: I18nText
  /** A wrong code. Default: `errorMessages[invalidCode]`, else localized "Invalid code. Please try again." */
  errorMessage?: I18nText
  /** What to do without the device, at the end of the step; a node can carry a link. Default: none. */
  lostAccess?: I18nText | ReactNode
}

type Credentials = { identifier: string; password: string }

export interface SignInFormProps {
  /** Key the identifier is sent under to the credentials provider. Default: `'email'`. */
  identifierName?: string
  /** Default: localized "Email". */
  identifierLabel?: I18nText
  /** `'email'` also validates the format. Default: `'email'`. */
  identifierType?: 'email' | 'text' | 'tel'
  identifierPlaceholder?: I18nText
  passwordPlaceholder?: I18nText
  /** Focuses the identifier field on mount (a sign-in page with nothing else to do). */
  autoFocus?: boolean
  /** Applied to the trimmed identifier before sign-in (e.g. lowercase, strip a CPF mask). */
  normalizeIdentifier?: (value: string) => string
  /**
   * Where to go after signing in when the URL carries no same-origin
   * `?callbackUrl` (which always wins). Default: `'/'`.
   */
  callbackUrl?: string
  /** Renders a "Forgot your password?" link. */
  forgotPasswordHref?: string
  /**
   * Where that link sits: `'below'` the password field, or `'label'`, at the right of the
   * password label (Tab still reaches it after the password). Default: `'below'`.
   */
  forgotPasswordPosition?: 'below' | 'label'
  /**
   * Messages per next-auth error, looked up by `code` (the `code` of a custom
   * `CredentialsSignin` subclass) and then by `error`. Unmapped errors get the
   * localized "invalid credentials" (`CredentialsSignin`) or a generic failure.
   * A value may be a React node, e.g. a message with an action link.
   */
  errorMessages?: Record<string, I18nText | ReactNode>
  /**
   * Handles a second factor asked by `authorize()`: when sign-in fails with
   * `secondFactor.code`, the form keeps the identifier and password, asks for
   * a one-time code and signs in again with it under `fieldName`. A refused code
   * is never sent twice.
   */
  secondFactor?: SignInFormSecondFactor
  /**
   * An error to show before any attempt, e.g. from a `?error=ticket` the page
   * read. Same alert (and `errorClassName`, called with `undefined`) as a failed
   * attempt; cleared by the next submit.
   */
  initialError?: I18nText | ReactNode
  /**
   * Classes for the error alert, merged over the default (destructive) style;
   * a function receives the error `code` (or `error`) to restyle one case,
   * e.g. a warning-colored notice for an SSO-only account.
   */
  errorClassName?: string | ((code: string | undefined) => string | undefined)
  /**
   * Replaces `signIn('credentials', ...)` for apps that authenticate another
   * way. Resolve `{ error }` to show an error, anything else to succeed.
   */
  onSubmit?: (values: SignInFormValues) => Promise<SignInFormResult>
  /**
   * Replaces `router.push(url)` + `router.refresh()` after a successful
   * sign-in, e.g. a full reload or a role-based home. Receives the resolved url.
   */
  onSuccess?: (url: string) => void | Promise<void>
  className?: string
  /** Classes for the submit button (merged with `w-full`). */
  submitClassName?: string
}

/**
 * SignInForm - credentials sign-in (identifier + password) over next-auth.
 *
 * Validates with zod, shows a password visibility toggle, stays pending until
 * navigation, maps next-auth errors to localized messages and only follows a
 * `?callbackUrl` on the same origin (no open redirect). With `secondFactor`,
 * a code asked by `authorize()` gets its own step. Branding goes around it:
 * the component renders the form only.
 *
 * @example
 * ```tsx
 * <SignInForm callbackUrl="/admin" forgotPasswordHref="/forgot-password" />
 * ```
 */
export function SignInForm({
  identifierName = 'email',
  identifierLabel,
  identifierType = 'email',
  identifierPlaceholder,
  passwordPlaceholder,
  autoFocus,
  normalizeIdentifier,
  callbackUrl = '/',
  forgotPasswordHref,
  forgotPasswordPosition = 'below',
  errorMessages,
  secondFactor,
  initialError,
  errorClassName,
  onSubmit,
  onSuccess,
  className,
  submitClassName,
}: SignInFormProps) {
  const t = useTelamonjsT()
  const text = useText()
  const router = useRouter()
  const id = useId()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ReactNode>(null)
  const [errorCode, setErrorCode] = useState<string | undefined>()
  const [attempted, setAttempted] = useState(false)
  const node = (value: I18nText | ReactNode) => (isMessageRef(value) ? text(value) : value)
  const shownError = attempted ? error : node(initialError)
  const [showPassword, setShowPassword] = useState(false)
  // The second-factor step: the credentials it signs in with again, and which code it asks for.
  const [step, setStep] = useState<{ values: Credentials; recovery: boolean } | null>(null)
  const [factorCode, setFactorCode] = useState('')
  const [factorError, setFactorError] = useState<string>()
  const factorRef = useRef<HTMLInputElement>(null)
  // One request at a time: `pending` only stops a second submit after the next render.
  const busy = useRef(false)
  // Codes the server refused or already took: another send counts towards a lockout, so there is none.
  const spent = useRef(new Set<string>())
  // The field to focus when the code step gives way to the first one.
  const returnTo = useRef<keyof Credentials | null>(null)

  const schema = useMemo(() => {
    const required = t('validation.required')
    const identifier = z.string().trim().min(1, required)
    return z.object({
      identifier:
        identifierType === 'email' ? identifier.email(t('validation.invalidEmail')) : identifier,
      password: z.string().min(1, required),
    })
  }, [t, identifierType])

  const {
    register,
    handleSubmit,
    getValues,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm<Credentials>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '' },
  })

  // Focus the code input on entering the step, switching code kind and after a failed attempt.
  useEffect(() => {
    if (pending) return
    if (step) factorRef.current?.focus()
    else if (returnTo.current) {
      setFocus(returnTo.current, { shouldSelect: true })
      returnTo.current = null
    }
  }, [step, pending, setFocus])

  const errorText = (res: { error?: string | null; code?: string | null }) => {
    const custom = (res.code && errorMessages?.[res.code]) || (res.error && errorMessages?.[res.error])
    if (isValidElement(custom)) return custom
    if (custom) return text(custom as I18nText) ?? ''
    return res.error === 'CredentialsSignin' ? t('auth.invalidCredentials') : t('auth.signInError')
  }

  const codeField = secondFactor?.fieldName ?? 'code'
  const recoveryField =
    (typeof secondFactor?.recovery === 'object' && secondFactor.recovery.fieldName) || 'recoveryCode'

  const spentKey = (values: Credentials, factor: Record<string, string>) =>
    JSON.stringify([values.identifier, factor])

  /** A wrong code: empties the field and says so, on the code step. */
  const refuse = (code: string | undefined, recovery: boolean) => {
    const options = recovery ? secondFactor?.recovery : secondFactor
    const own = typeof options === 'object' ? options.errorMessage : undefined
    const mapped = code ? errorMessages?.[code] : undefined
    setFactorCode('')
    setErrorCode(code)
    setError(text(own) ?? (mapped ? node(mapped) : t('auth.secondFactorInvalid')))
  }

  const attempt = async (values: Credentials, factor?: Record<string, string>) => {
    if (busy.current) return
    busy.current = true
    const release = () => {
      busy.current = false
      setPending(false)
    }
    setPending(true)
    setError(null)
    let accepted = false
    const url =
      sameOriginPath(new URLSearchParams(window.location.search).get('callbackUrl')) ??
      sameOriginPath(callbackUrl) ??
      '/'
    try {
      const res = onSubmit
        ? await onSubmit({ ...values, ...factor })
        : await signIn('credentials', {
            [identifierName]: values.identifier,
            password: values.password,
            ...factor,
            redirect: false,
            callbackUrl: url,
          })
      if (res?.error && !step && secondFactor && res.code === secondFactor.code) {
        setStep({ values, recovery: false })
        release()
        return
      }
      // The server asking for the code again also means it refused this one.
      if (res?.error && step && factor && res.code && (res.code === secondFactor?.invalidCode || res.code === secondFactor?.code)) {
        spent.current.add(spentKey(values, factor))
        refuse(res.code, step.recovery)
        release()
        return
      }
      if (res?.error) {
        if (step) {
          // Not about the code (locked, expired...): only a new sign-in can answer it.
          returnTo.current = 'password'
          setStep(null)
          setFactorCode('')
        }
        setErrorCode(res.code ?? res.error ?? undefined)
        setError(errorText(res))
        release()
        return
      }
      accepted = true
      // Stays pending: the page is about to change.
      if (onSuccess) await onSuccess(url)
      else {
        router.push(url)
        router.refresh()
      }
    } catch {
      // No answer: the code was not refused, so it stays and may be sent again. A throw of
      // onSuccess or of the navigation comes after the server took it.
      if (accepted && factor) {
        spent.current.add(spentKey(values, factor))
        setFactorCode('')
      }
      setErrorCode(undefined)
      setError(t('auth.signInError'))
      release()
    }
  }

  const submit = (raw: Credentials) =>
    attempt({
      identifier: normalizeIdentifier ? normalizeIdentifier(raw.identifier) : raw.identifier,
      password: raw.password,
    })

  const codeLength = step?.recovery ? undefined : secondFactor?.codeLength

  const submitFactor = (current: NonNullable<typeof step>) => {
    // An authenticator code may be pasted as "123 456"; a recovery code keeps its inner characters.
    const value = current.recovery ? factorCode.trim() : factorCode.replace(/\s/g, '')
    // A short code is surely wrong, and a wrong code counts towards a lockout.
    if (!value || (codeLength && value.length !== codeLength)) {
      setFactorError(value && codeLength ? t('auth.secondFactorIncomplete', { count: codeLength }) : t('validation.required'))
      factorRef.current?.focus()
      return
    }
    setFactorError(undefined)
    const factor = { [current.recovery ? recoveryField : codeField]: value }
    if (spent.current.has(spentKey(current.values, factor))) {
      refuse(secondFactor?.invalidCode ?? secondFactor?.code, current.recovery)
      factorRef.current?.focus()
      return
    }
    return attempt(current.values, factor)
  }

  const changeStep = (next: typeof step) => {
    setStep(next)
    setFactorCode('')
    setFactorError(undefined)
    setError(null)
  }

  const switchAccount = () => {
    // Whoever signs in next must not find this account's password in the field.
    setValue('password', '')
    returnTo.current = 'identifier'
    changeStep(null)
  }

  const besideLabel = Boolean(forgotPasswordHref) && forgotPasswordPosition === 'label'
  const forgotLink = forgotPasswordHref && (
    <Link
      href={forgotPasswordHref}
      className={cn(
        'text-sm text-muted-foreground hover:text-foreground hover:underline',
        // drawn beside the label, but after the field in the document: Tab follows the document
        besideLabel && 'col-start-2 row-start-1 leading-none'
      )}
    >
      {t('auth.forgotPassword')}
    </Link>
  )

  const identifierId = `${id}-identifier`
  const passwordId = `${id}-password`
  const factorId = `${id}-factor`
  const factorProps = {
    ref: factorRef,
    id: factorId,
    value: factorCode,
    disabled: pending,
    'aria-invalid': factorError ? true : undefined,
    'aria-describedby': [`${factorId}-description`, factorError && `${factorId}-error`].filter(Boolean).join(' '),
  }

  return (
    <form
      onSubmit={e => {
        setAttempted(true) // clears initialError even when validation stops the attempt
        if (!step) return handleSubmit(submit)(e)
        e.preventDefault()
        return submitFactor(step)
      }}
      noValidate className={cn('space-y-4', className)}>
      {shownError && (
        <div
          role='alert'
          className={cn(
            'rounded-md bg-destructive/10 p-3 text-sm text-red-700 dark:text-red-400',
            typeof errorClassName === 'function' ? errorClassName(errorCode) : errorClassName
          )}
        >
          {shownError}
        </div>
      )}

      {step ? (
        // The identifier and password stay in `step.values`; only the code is asked for.
        <div className='space-y-2'>
          {secondFactor?.title && <h2 className='text-lg font-semibold leading-tight'>{text(secondFactor.title)}</h2>}
          {/* As typed: nothing here comes from the server */}
          <p className='break-words pb-2 text-sm text-muted-foreground'>{getValues('identifier').trim()}</p>
          <Label htmlFor={factorId}>
            {step.recovery
              ? t('auth.recoveryCodeLabel')
              : (text(secondFactor?.label) ?? t('auth.secondFactorLabel'))}
          </Label>
          {codeLength ? (
            <InputOTP
              {...factorProps}
              maxLength={codeLength}
              pattern={REGEXP_ONLY_DIGITS}
              autoComplete='one-time-code'
              containerClassName='w-full'
              onChange={setFactorCode}
              onComplete={() => submitFactor(step)}
              // A paste replaces the code. Anything but a code ("1234-5678" may be a recovery
              // code) is ignored: cut to the length, it would be sent as a wrong code.
              pasteTransformer={(pasted) => {
                const digits = pasted.replace(/[\s-]/g, '')
                if (!/^\d+$/.test(digits) || digits.length > codeLength) return ''
                factorRef.current?.select()
                return digits
              }}
            >
              <InputOTPGroup aria-hidden='true' className='w-full'>
                {Array.from({ length: codeLength }, (_, index) => (
                  <InputOTPSlot key={index} index={index} className='h-11 w-full text-base' />
                ))}
              </InputOTPGroup>
            </InputOTP>
          ) : (
            <Input
              {...factorProps}
              type='text'
              inputMode={step.recovery ? 'text' : 'numeric'}
              autoComplete={step.recovery ? 'off' : 'one-time-code'}
              autoCapitalize='none'
              autoCorrect='off'
              spellCheck={false}
              onChange={(e) => setFactorCode(e.target.value)}
            />
          )}
          <p id={`${factorId}-description`} className='text-sm text-muted-foreground'>
            {step.recovery
              ? t('auth.recoveryCodeDescription')
              : (text(secondFactor?.description) ?? t('auth.secondFactorDescription'))}
          </p>
          <FieldError id={`${factorId}-error`} message={factorError} />
        </div>
      ) : (
        <>
          <div className='space-y-2'>
            <Label htmlFor={identifierId}>{text(identifierLabel) ?? t('auth.identifierLabel')}</Label>
            <Input
              id={identifierId}
              type={identifierType}
              autoComplete='username'
              autoCapitalize='none'
              autoCorrect='off'
              spellCheck={false}
              placeholder={text(identifierPlaceholder)}
              // opt-in: a page whose only task is signing in
              autoFocus={autoFocus}
              disabled={pending}
              aria-invalid={errors.identifier ? true : undefined}
              aria-describedby={errors.identifier ? `${identifierId}-error` : undefined}
              {...register('identifier')}
            />
            <FieldError id={`${identifierId}-error`} message={errors.identifier?.message} />
          </div>

          <div className='space-y-2'>
            <div className={besideLabel ? 'grid grid-cols-[1fr_auto] items-center gap-2' : 'space-y-2'}>
              <Label htmlFor={passwordId}>{t('auth.passwordLabel')}</Label>
              <div className={cn('relative', besideLabel && 'col-span-2')}>
                <Input
                  id={passwordId}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete='current-password'
                  placeholder={text(passwordPlaceholder)}
                  className='pr-10'
                  disabled={pending}
                  aria-invalid={errors.password ? true : undefined}
                  aria-describedby={errors.password ? `${passwordId}-error` : undefined}
                  {...register('password')}
                />
                <Button
                  type='button'
                  variant='ghost'
                  size='icon'
                  className='absolute right-0 top-0 text-muted-foreground hover:bg-transparent'
                  aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}
                  aria-controls={passwordId}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? <EyeOff aria-hidden='true' /> : <Eye aria-hidden='true' />}
                </Button>
              </div>
              {besideLabel && forgotLink}
            </div>
            <FieldError id={`${passwordId}-error`} message={errors.password?.message} />
          </div>

          {forgotLink && !besideLabel && <div className='flex justify-end'>{forgotLink}</div>}
        </>
      )}

      {/* data-testid kept from the CLI template's form, which e2e suites already target */}
      <Button type='submit' className={cn('w-full', submitClassName)} loading={pending} data-testid='submit-button'>
        {pending ? t('auth.submitting') : step ? t('auth.secondFactorSubmit') : t('auth.submit')}
      </Button>

      {step && (
        <div className='flex flex-wrap justify-between gap-2'>
          <Button
            type='button'
            variant='link'
            className='h-auto p-0 text-muted-foreground'
            disabled={pending}
            onClick={switchAccount}
            data-testid='second-factor-back'
          >
            {t('auth.secondFactorBack')}
          </Button>
          {secondFactor?.recovery && (
            <Button
              type='button'
              variant='link'
              className='h-auto p-0 text-muted-foreground'
              disabled={pending}
              onClick={() => changeStep({ ...step, recovery: !step.recovery })}
              data-testid='second-factor-switch'
            >
              {step.recovery ? t('auth.useAuthenticatorCode') : t('auth.useRecoveryCode')}
            </Button>
          )}
        </div>
      )}
      {step && secondFactor?.lostAccess && (
        <div className='text-sm text-muted-foreground'>{node(secondFactor.lostAccess)}</div>
      )}
    </form>
  )
}
