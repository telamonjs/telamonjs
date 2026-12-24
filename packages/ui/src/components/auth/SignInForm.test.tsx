/**
 * SignInForm against the REAL Button/Input/Label primitives; next-auth's
 * signIn and the Next router are the only mocks.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { msg } from '../../i18n/msg'
import { SignInForm } from './SignInForm'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-label')
vi.unmock('@radix-ui/react-slot')

const { signIn, push, refresh } = vi.hoisted(() => ({
  signIn: vi.fn(),
  push: vi.fn(),
  refresh: vi.fn(),
}))
vi.mock('next-auth/react', () => ({ signIn }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }))

const ok = { ok: true, error: undefined, code: undefined, status: 200, url: '/' }

function setSearch(search: string) {
  window.history.replaceState({}, '', `/sign-in${search}`)
}

async function fillAndSubmit(identifier = 'ana@example.com', password = 'secret') {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText('E-mail'), identifier)
  await user.type(screen.getByLabelText('Senha'), password)
  await user.click(screen.getByRole('button', { name: 'Entrar' }))
  return user
}

beforeEach(() => {
  signIn.mockResolvedValue(ok)
  setSearch('')
})
afterEach(() => setSearch(''))

describe('SignInForm', () => {
  describe('Rendering', () => {
    it('renders localized identifier and password fields with login autocomplete hints', () => {
      render(<SignInForm />)
      const identifier = screen.getByLabelText('E-mail')
      expect(identifier).toHaveAttribute('type', 'email')
      expect(identifier).toHaveAttribute('autocomplete', 'username')
      const password = screen.getByLabelText('Senha')
      expect(password).toHaveAttribute('type', 'password')
      expect(password).toHaveAttribute('autocomplete', 'current-password')
      expect(screen.getByRole('button', { name: 'Entrar' })).toHaveAttribute('type', 'submit')
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('identifier label/type/placeholder are configurable; labels accept I18nText', () => {
      render(
        <SignInForm
          identifierLabel={msg('telamonjs.impersonation.userLabel')}
          identifierType='text'
          identifierPlaceholder='jdoe'
        />
      )
      const identifier = screen.getByLabelText('Usuário')
      expect(identifier).toHaveAttribute('type', 'text')
      expect(identifier).toHaveAttribute('placeholder', 'jdoe')
    })

    it('renders the forgot-password link only with forgotPasswordHref', () => {
      const { rerender } = render(<SignInForm />)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      rerender(<SignInForm forgotPasswordHref='/forgot-password' />)
      expect(screen.getByRole('link', { name: 'Esqueceu a senha?' })).toHaveAttribute(
        'href',
        '/forgot-password'
      )
    })
  })

  describe('forgotPasswordPosition', () => {
    it("'label': the link is beside the password label, and Tab reaches it after the password", async () => {
      const user = userEvent.setup()
      const { container } = render(<SignInForm forgotPasswordHref='/forgot-password' forgotPasswordPosition='label' />)
      const link = screen.getByRole('link', { name: 'Esqueceu a senha?' })
      expect(link).toHaveClass('col-start-2', 'row-start-1')
      expect(link.parentElement).toContainElement(screen.getByLabelText('Senha'))
      const order = []
      for (let i = 0; i < 5; i++) {
        await user.tab()
        order.push(document.activeElement)
      }
      expect(order).toEqual([
        screen.getByLabelText('E-mail'),
        screen.getByLabelText('Senha'),
        screen.getByRole('button', { name: 'Mostrar senha' }),
        link,
        screen.getByRole('button', { name: 'Entrar' }),
      ])
      expect(await axe(container)).toHaveNoViolations()
    })

    it('has no link without forgotPasswordHref, and stays under the field by default', () => {
      const { rerender } = render(<SignInForm forgotPasswordPosition='label' />)
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      rerender(<SignInForm forgotPasswordHref='/forgot-password' />)
      expect(screen.getByRole('link').parentElement).not.toContainElement(screen.getByLabelText('Senha'))
    })
  })

  describe('Interactions', () => {
    it('signs in with credentials and navigates to "/" by default', async () => {
      render(<SignInForm />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
      expect(signIn).toHaveBeenCalledWith('credentials', {
        email: 'ana@example.com',
        password: 'secret',
        redirect: false,
        callbackUrl: '/',
      })
      expect(refresh).toHaveBeenCalled()
    })

    it('sends the identifier under identifierName, after normalizeIdentifier', async () => {
      render(
        <SignInForm
          identifierName='login'
          identifierType='text'
          normalizeIdentifier={(v) => v.toLowerCase()}
        />
      )
      await fillAndSubmit('  JDoe ')
      await waitFor(() => expect(signIn).toHaveBeenCalled())
      expect(signIn.mock.calls[0][1]).toMatchObject({ login: 'jdoe', password: 'secret' })
      expect(signIn.mock.calls[0][1]).not.toHaveProperty('email')
    })

    it('follows a same-origin ?callbackUrl, relative or absolute', async () => {
      setSearch('?callbackUrl=%2Fadmin%2Fusers%3Fpage%3D2')
      const { unmount } = render(<SignInForm callbackUrl='/admin' />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/admin/users?page=2'))
      unmount()

      push.mockClear()
      setSearch(`?callbackUrl=${encodeURIComponent(`${window.location.origin}/reports#top`)}`)
      render(<SignInForm />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/reports#top'))
    })

    it('ignores a cross-origin ?callbackUrl (open redirect) and uses the callbackUrl prop', async () => {
      setSearch('?callbackUrl=https%3A%2F%2Fother.example%2Fphish')
      render(<SignInForm callbackUrl='/admin' />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/admin'))
      expect(signIn.mock.calls[0][1]).toMatchObject({ callbackUrl: '/admin' })
    })

    it('treats protocol-relative ?callbackUrl as cross-origin', async () => {
      setSearch('?callbackUrl=%2F%2Fother.example')
      render(<SignInForm />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
    })

    it.each([
      '/.//other.example/page',
      '/%2e//other.example/page',
      '/admin/..//other.example/page',
      'ORIGIN//other.example/page',
    ])('rejects a same-origin ?callbackUrl whose path normalizes to "//" (%s)', async (raw) => {
      setSearch(`?callbackUrl=${encodeURIComponent(raw.replace('ORIGIN', window.location.origin))}`)
      render(<SignInForm callbackUrl='/admin' />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalledWith('/admin'))
      expect(signIn.mock.calls[0][1]).toMatchObject({ callbackUrl: '/admin' })
    })

    it('toggles password visibility', async () => {
      const user = userEvent.setup()
      render(<SignInForm />)
      const password = screen.getByLabelText('Senha')
      await user.click(screen.getByRole('button', { name: 'Mostrar senha' }))
      expect(password).toHaveAttribute('type', 'text')
      await user.click(screen.getByRole('button', { name: 'Ocultar senha' }))
      expect(password).toHaveAttribute('type', 'password')
      expect(signIn).not.toHaveBeenCalled()
    })

    it('onSubmit replaces next-auth; its { error } result maps like signIn', async () => {
      const onSubmit = vi.fn().mockResolvedValueOnce({ error: 'CredentialsSignin' })
      render(<SignInForm onSubmit={onSubmit} />)
      await fillAndSubmit()
      expect(await screen.findByRole('alert')).toHaveTextContent('Credenciais inválidas')
      expect(onSubmit).toHaveBeenCalledWith({ identifier: 'ana@example.com', password: 'secret' })
      expect(signIn).not.toHaveBeenCalled()
      expect(push).not.toHaveBeenCalled()
    })

    it('onSuccess replaces router navigation and receives the resolved url', async () => {
      const onSuccess = vi.fn()
      setSearch('?callbackUrl=%2Fadmin')
      render(<SignInForm onSuccess={onSuccess} />)
      await fillAndSubmit()
      await waitFor(() => expect(onSuccess).toHaveBeenCalledWith('/admin'))
      expect(push).not.toHaveBeenCalled()
    })
  })

  describe('State Management', () => {
    it('shows field errors and does not call signIn when invalid', async () => {
      const user = userEvent.setup()
      render(<SignInForm />)
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      expect(await screen.findAllByText('Campo obrigatório')).toHaveLength(2)
      expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-invalid', 'true')

      await user.type(screen.getByLabelText('E-mail'), 'not-an-email')
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      expect(await screen.findByText('E-mail inválido')).toBeInTheDocument()
      expect(signIn).not.toHaveBeenCalled()
    })

    it('is pending while signing in: busy button with "Entrando...", fields disabled', async () => {
      let resolve!: (v: typeof ok) => void
      signIn.mockReturnValueOnce(new Promise((r) => (resolve = r)))
      render(<SignInForm />)
      await fillAndSubmit()
      const button = await screen.findByRole('button', { name: /Entrando/ })
      expect(button).toBeDisabled()
      expect(button).toHaveAttribute('aria-busy', 'true')
      expect(screen.getByLabelText('E-mail')).toBeDisabled()
      await act(async () => resolve(ok))
    })

    it.each([
      ['CredentialsSignin', 'credentials', 'Credenciais inválidas'],
      ['AccessDenied', undefined, 'Não foi possível entrar'],
    ])('maps next-auth error %s to a localized alert', async (error, code, text) => {
      signIn.mockResolvedValueOnce({ ok: false, error, code, status: 401, url: null })
      render(<SignInForm />)
      await fillAndSubmit()
      expect(await screen.findByRole('alert')).toHaveTextContent(text)
      expect(push).not.toHaveBeenCalled()
      expect(screen.getByRole('button', { name: 'Entrar' })).toBeEnabled()
    })

    it('errorMessages maps a custom CredentialsSignin code (and accepts I18nText)', async () => {
      signIn.mockResolvedValueOnce({ ok: false, error: 'CredentialsSignin', code: 'locked', status: 401, url: null })
      render(<SignInForm errorMessages={{ locked: 'Too many attempts, wait 15 minutes.' }} />)
      await fillAndSubmit()
      expect(await screen.findByRole('alert')).toHaveTextContent('Too many attempts, wait 15 minutes.')
    })

    it('errorMessages accepts a ReactNode, e.g. a message with an action link', async () => {
      signIn.mockResolvedValueOnce({ ok: false, error: 'CredentialsSignin', code: 'sso_only', status: 401, url: null })
      render(
        <SignInForm errorMessages={{ sso_only: <span>Use single sign-on: <a href='/sso'>continue</a></span> }} />
      )
      await fillAndSubmit()
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Use single sign-on: continue')
      expect(screen.getByRole('link', { name: 'continue' })).toHaveAttribute('href', '/sso')
    })

    it('errorClassName restyles the alert per error code (merged over the default)', async () => {
      signIn.mockResolvedValueOnce({ ok: false, error: 'CredentialsSignin', code: 'sso_only', status: 401, url: null })
      render(
        <SignInForm
          errorMessages={{ sso_only: 'Use single sign-on.' }}
          errorClassName={code => (code === 'sso_only' ? 'bg-amber-50 text-amber-900 border-l-4' : undefined)}
        />
      )
      await fillAndSubmit()
      const alert = await screen.findByRole('alert')
      expect(alert.className).toContain('bg-amber-50')
      expect(alert.className).toContain('border-l-4')
      expect(alert.className).not.toContain('bg-destructive/10')
    })

    it('autoFocus, passwordPlaceholder and submitClassName reach the fields', () => {
      render(<SignInForm autoFocus passwordPlaceholder='Your password' submitClassName='h-12' />)
      expect(screen.getByLabelText('E-mail')).toHaveFocus()
      expect(screen.getByLabelText('Senha')).toHaveAttribute('placeholder', 'Your password')
      expect(screen.getByRole('button', { name: 'Entrar' }).className).toContain('h-12')
    })

    it('a thrown error shows the generic message; the next attempt clears it', async () => {
      signIn.mockRejectedValueOnce(new Error('network'))
      render(<SignInForm />)
      const user = await fillAndSubmit()
      expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar')
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations, idle and with field and auth errors', async () => {
      const user = userEvent.setup()
      const { container } = render(<SignInForm forgotPasswordHref='/forgot-password' />)
      expect(await axe(container)).toHaveNoViolations()

      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      await screen.findAllByText('Campo obrigatório')
      expect(await axe(container)).toHaveNoViolations()

      signIn.mockResolvedValueOnce({ ok: false, error: 'CredentialsSignin', code: 'credentials', status: 401, url: null })
      await fillAndSubmit()
      await screen.findByRole('alert')
      expect(await axe(container)).toHaveNoViolations()
    })

    it('links field errors to their inputs via aria-describedby', async () => {
      const user = userEvent.setup()
      render(<SignInForm />)
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      await screen.findAllByText('Campo obrigatório')
      expect(screen.getByLabelText('Senha')).toHaveAccessibleDescription('Campo obrigatório')
    })
  })

  describe('initialError', () => {
    it('shows an initial error (string, msg() or node) in the same alert, styled by errorClassName', () => {
      const { rerender } = render(<SignInForm initialError='Ticket expired' errorClassName='bg-amber-50' />)
      expect(screen.getByRole('alert')).toHaveTextContent('Ticket expired')
      expect(screen.getByRole('alert')).toHaveClass('bg-amber-50')
      rerender(<SignInForm initialError={msg('telamonjs.auth.signInError')} />)
      expect(screen.getByRole('alert')).not.toHaveTextContent('telamonjs')
      rerender(<SignInForm initialError={<a href='/help'>Help</a>} />)
      expect(screen.getByRole('link', { name: 'Help' })).toBeInTheDocument()
    })

    it('is cleared by the next submit attempt (one alert, never stale)', async () => {
      render(<SignInForm initialError='Ticket expired' />)
      signIn.mockResolvedValueOnce({ ...ok, ok: false, error: 'CredentialsSignin' })
      await fillAndSubmit()
      const alerts = await screen.findAllByRole('alert')
      expect(alerts).toHaveLength(1)
      expect(alerts[0]).not.toHaveTextContent('Ticket expired')
    })

    it('is cleared even when validation stops the attempt', async () => {
      const user = userEvent.setup()
      render(<SignInForm initialError='Ticket expired' />)
      await user.click(screen.getByRole('button', { name: 'Entrar' }))
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('a successful attempt leaves no alert', async () => {
      render(<SignInForm initialError='Ticket expired' />)
      await fillAndSubmit()
      await waitFor(() => expect(push).toHaveBeenCalled())
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  describe('secondFactor', () => {
    const fail = (code: string) => ({ ok: false, error: 'CredentialsSignin', code, status: 401, url: null })
    const mfa = { code: 'mfa_required', invalidCode: 'mfa_invalid' }

    /** Submits the credentials and lands on the code step. */
    async function toCodeStep() {
      signIn.mockResolvedValueOnce(fail('mfa_required'))
      const user = await fillAndSubmit()
      await screen.findByLabelText('Código de verificação')
      return user
    }

    describe('Rendering', () => {
      it('replaces the identifier and password with a focused one-time-code input', async () => {
        render(<SignInForm secondFactor={mfa} forgotPasswordHref='/forgot-password' />)
        await toCodeStep()
        const code = screen.getByLabelText('Código de verificação')
        expect(code).toHaveAttribute('inputmode', 'numeric')
        expect(code).toHaveAttribute('autocomplete', 'one-time-code')
        await waitFor(() => expect(code).toHaveFocus())
        expect(code).toHaveAccessibleDescription('Digite o código do seu aplicativo autenticador.')
        expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()
        expect(screen.queryByLabelText('Senha')).not.toBeInTheDocument()
        expect(screen.queryByRole('link', { name: 'Esqueceu a senha?' })).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Verificar' })).toHaveAttribute('type', 'submit')
        expect(screen.getByRole('button', { name: 'Usar outra conta' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Usar um código de recuperação' })).not.toBeInTheDocument()
        // entering the step is not an error
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      })

      it('takes a custom label and description (I18nText)', async () => {
        render(
          <SignInForm
            secondFactor={{ ...mfa, label: msg('telamonjs.auth.recoveryCodeLabel'), description: 'Six digits' }}
          />
        )
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await fillAndSubmit()
        const code = await screen.findByLabelText('Código de recuperação')
        expect(code).toHaveAccessibleDescription('Six digits')
      })
    })

    describe('Interactions', () => {
      it('signs in again with the identifier, the password and the code under fieldName', async () => {
        render(<SignInForm identifierName='login' identifierType='text' secondFactor={{ ...mfa, fieldName: 'totp' }} />)
        const user = await toCodeStep()
        await user.type(screen.getByLabelText('Código de verificação'), '123 456')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
        expect(signIn).toHaveBeenLastCalledWith('credentials', {
          login: 'ana@example.com',
          password: 'secret',
          totp: '123456',
          redirect: false,
          callbackUrl: '/',
        })
      })

      it('sends the code under "code" by default, and through onSubmit too', async () => {
        const onSubmit = vi.fn().mockResolvedValueOnce(fail('mfa_required')).mockResolvedValueOnce(undefined)
        render(<SignInForm secondFactor={mfa} onSubmit={onSubmit} />)
        const user = await fillAndSubmit()
        await user.type(await screen.findByLabelText('Código de verificação'), '654321')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(onSubmit).toHaveBeenLastCalledWith({ identifier: 'ana@example.com', password: 'secret', code: '654321' })
        expect(signIn).not.toHaveBeenCalled()
      })

      it('"use another account" returns to the first step, on the identifier, without the password', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        await user.click(screen.getByRole('button', { name: 'Usar outra conta' }))
        expect(screen.getByLabelText('E-mail')).toHaveValue('ana@example.com')
        expect(screen.getByLabelText('Senha')).toHaveValue('')
        expect(screen.queryByLabelText('Código de verificação')).not.toBeInTheDocument()
        expect(screen.getByRole('button', { name: 'Entrar' })).toBeInTheDocument()
        await waitFor(() => expect(screen.getByLabelText('E-mail')).toHaveFocus())
      })

      it('shows the account as it was typed, never something from the server', async () => {
        render(<SignInForm secondFactor={mfa} identifierType='text' normalizeIdentifier={(v) => v.replace(/\D/g, '')} />)
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await fillAndSubmit(' 123.456 ')
        await screen.findByLabelText('Código de verificação')
        expect(screen.getByText('123.456')).toBeInTheDocument()
        expect(signIn.mock.calls[0][1]).toMatchObject({ email: '123456' })
      })

      it('recovery: switches to a text input sent under "recoveryCode", and back', async () => {
        render(<SignInForm secondFactor={{ ...mfa, recovery: true }} />)
        const user = await toCodeStep()
        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        const recovery = screen.getByLabelText('Código de recuperação')
        expect(recovery).toHaveAttribute('inputmode', 'text')
        expect(recovery).not.toHaveAttribute('autocomplete', 'one-time-code')
        await waitFor(() => expect(recovery).toHaveFocus())

        await user.click(screen.getByRole('button', { name: 'Usar o código do autenticador' }))
        expect(screen.getByLabelText('Código de verificação')).toHaveAttribute('inputmode', 'numeric')

        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        await user.type(screen.getByLabelText('Código de recuperação'), ' abcd-efgh ')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn.mock.calls.at(-1)?.[1]).toMatchObject({ recoveryCode: 'abcd-efgh' })
        expect(signIn.mock.calls.at(-1)?.[1]).not.toHaveProperty('code')
      })

      it('recovery: { fieldName } sets the recovery key', async () => {
        render(<SignInForm secondFactor={{ ...mfa, recovery: { fieldName: 'backup' } }} />)
        const user = await toCodeStep()
        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        await user.type(screen.getByLabelText('Código de recuperação'), 'abcd')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn.mock.calls.at(-1)?.[1]).toMatchObject({ backup: 'abcd' })
      })
    })

    describe('State Management', () => {
      it('a wrong code shows the localized error and keeps the code step, cleared and focused', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        const code = screen.getByLabelText('Código de verificação')
        await user.type(code, '000000')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido. Tente novamente.')
        expect(code).toHaveValue('')
        await waitFor(() => expect(code).toHaveFocus())
        expect(push).not.toHaveBeenCalled()
      })

      it('errorMessages overrides the wrong-code message', async () => {
        render(<SignInForm secondFactor={mfa} errorMessages={{ mfa_invalid: 'Nope, try the next code.' }} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await user.type(screen.getByLabelText('Código de verificação'), '000000')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Nope, try the next code.')
      })

      it('requires the code before signing in again', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByText('Campo obrigatório')).toBeInTheDocument()
        expect(screen.getByLabelText('Código de verificação')).toHaveAttribute('aria-invalid', 'true')
        expect(signIn).toHaveBeenCalledTimes(1)
      })

      it('is pending while verifying: busy button, code input disabled', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        let resolve!: (v: typeof ok) => void
        signIn.mockReturnValueOnce(new Promise((r) => (resolve = r)))
        await user.type(screen.getByLabelText('Código de verificação'), '123456')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByRole('button', { name: /Entrando/ })).toHaveAttribute('aria-busy', 'true')
        expect(screen.getByLabelText('Código de verificação')).toBeDisabled()
        await act(async () => resolve(ok))
      })
    })

    describe('Edge Cases', () => {
      it('without secondFactor, the code error is an ordinary credentials error', async () => {
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        render(<SignInForm />)
        await fillAndSubmit()
        expect(await screen.findByRole('alert')).toHaveTextContent('Credenciais inválidas')
        expect(screen.queryByLabelText('Código de verificação')).not.toBeInTheDocument()
      })

      it('the server asking for the code again on the code step reads as a wrong code', async () => {
        render(<SignInForm secondFactor={{ code: 'mfa_required' }} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await user.type(screen.getByLabelText('Código de verificação'), '111111')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido')
      })

      it('a network failure keeps the step and the code, which may be sent again; leaving clears the alert', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        signIn.mockRejectedValueOnce(new Error('network')).mockRejectedValueOnce(new Error('network'))
        await user.type(screen.getByLabelText('Código de verificação'), '123456')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar')
        expect(screen.getByLabelText('Código de verificação')).toHaveValue('123456')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(signIn).toHaveBeenCalledTimes(3))
        expect(signIn.mock.calls[2][1]).toMatchObject({ code: '123456' })
        await screen.findByRole('alert')
        await user.click(screen.getByRole('button', { name: 'Usar outra conta' }))
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      })
    })

    describe('Answers of the code step', () => {
      const send = async (user: ReturnType<typeof userEvent.setup>, code: string, label = 'Código de verificação') => {
        const input = screen.getByLabelText(label)
        await user.clear(input)
        await user.type(input, code)
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
      }

      it.each([
        ['locked', { locked: 'Too many attempts.' }, 'Too many attempts.'],
        ['expired', undefined, 'Credenciais inválidas'],
      ])('any other answer (%s) goes back to the password, with its message', async (code, errorMessages, message) => {
        render(<SignInForm secondFactor={mfa} errorMessages={errorMessages} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail(code))
        await send(user, '123456')
        expect(await screen.findByRole('alert')).toHaveTextContent(message)
        expect(screen.queryByLabelText('Código de verificação')).not.toBeInTheDocument()
        expect(screen.getByLabelText('E-mail')).toHaveValue('ana@example.com')
        await waitFor(() => expect(screen.getByLabelText('Senha')).toHaveFocus())
        // signing in again starts a clean code step
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await user.click(screen.getByRole('button', { name: 'Entrar' }))
        expect(await screen.findByLabelText('Código de verificação')).toHaveValue('')
        expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      })

      it('never sends a refused code again, even after signing in again', async () => {
        render(<SignInForm secondFactor={mfa} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await send(user, '000000')
        await screen.findByRole('alert')
        await send(user, '000 000')
        expect(screen.getByRole('alert')).toHaveTextContent('Código inválido')
        expect(screen.getByLabelText('Código de verificação')).toHaveValue('')
        expect(signIn).toHaveBeenCalledTimes(2)

        await user.click(screen.getByRole('button', { name: 'Usar outra conta' }))
        await user.type(screen.getByLabelText('Senha'), 'secret')
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await user.click(screen.getByRole('button', { name: 'Entrar' }))
        await screen.findByLabelText('Código de verificação')
        await send(user, '000000')
        expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido')
        expect(signIn).toHaveBeenCalledTimes(3)

        await send(user, '123456')
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn).toHaveBeenCalledTimes(4)
      })

      it.each([
        ['onSuccess', { onSuccess: () => Promise.reject(new Error('session')) }],
        ['the navigation', {}],
      ])('a throw of %s after the server accepted empties the code: it is spent, and never sent again', async (what, props) => {
        if (what === 'the navigation') {
          push.mockImplementationOnce(() => {
            throw new Error('router')
          })
        }
        render(<SignInForm secondFactor={mfa} {...props} />)
        const user = await toCodeStep()
        await send(user, '123456')
        expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível entrar')
        expect(screen.getByLabelText('Código de verificação')).toHaveValue('')
        await send(user, '123456')
        expect(screen.getByRole('alert')).toHaveTextContent('Código inválido')
        expect(signIn).toHaveBeenCalledTimes(2)
      })

      it('one request at a time, on both steps', async () => {
        const { container } = render(<SignInForm secondFactor={mfa} />)
        const form = container.querySelector('form')!
        const user = userEvent.setup()
        await user.type(screen.getByLabelText('E-mail'), 'ana@example.com')
        await user.type(screen.getByLabelText('Senha'), 'secret')
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        fireEvent.submit(form)
        fireEvent.submit(form)
        await user.type(await screen.findByLabelText('Código de verificação'), '123456')
        expect(signIn).toHaveBeenCalledTimes(1)
        act(() => {
          form.requestSubmit()
          form.requestSubmit()
        })
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn).toHaveBeenCalledTimes(2)
      })

      it('texts: title, wrong code, wrong recovery code and "lost access?"', async () => {
        const { container } = render(
          <SignInForm
            errorMessages={{ mfa_invalid: 'Both kinds.', CredentialsSignin: 'Wrong email or password.' }}
            secondFactor={{
              ...mfa,
              title: 'Two-step verification',
              errorMessage: 'Wrong code.',
              recovery: { errorMessage: msg('telamonjs.auth.recoveryCodeLabel') },
              lostAccess: <a href='/help'>Lost access?</a>,
            }}
          />
        )
        expect(screen.queryByRole('link', { name: 'Lost access?' })).not.toBeInTheDocument()
        const user = await toCodeStep()
        expect(screen.getByRole('heading', { name: 'Two-step verification' })).toBeInTheDocument()
        expect(screen.getByRole('link', { name: 'Lost access?' })).toHaveAttribute('href', '/help')
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await send(user, '000000')
        expect(await screen.findByRole('alert')).toHaveTextContent('Wrong code.')
        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        signIn.mockResolvedValueOnce(fail('mfa_required'))
        await send(user, 'abcd', 'Código de recuperação')
        expect(await screen.findByRole('alert')).toHaveTextContent('Código de recuperação')
        expect(await axe(container)).toHaveNoViolations()
      })

      it('a wrong code never reads as a wrong password', async () => {
        render(<SignInForm secondFactor={mfa} errorMessages={{ CredentialsSignin: 'Wrong email or password.' }} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await send(user, '000000')
        expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido')
      })
    })

    describe('codeLength (boxes)', () => {
      const boxed = { ...mfa, codeLength: 6 }
      const code = () => screen.getByLabelText('Código de verificação')
      // jsdom has no layout: input-otp asks for it to make room for a password manager's badge
      beforeEach(() => {
        document.elementFromPoint = () => null
      })

      it('shows one box per digit over a single focused one-time-code input', async () => {
        const { container } = render(<SignInForm secondFactor={boxed} />)
        await toCodeStep()
        expect(screen.getAllByRole('textbox')).toEqual([code()])
        expect(code()).toHaveAttribute('autocomplete', 'one-time-code')
        expect(code()).toHaveAttribute('inputmode', 'numeric')
        expect(code()).toHaveAttribute('maxlength', '6')
        await waitFor(() => expect(code()).toHaveFocus())
        expect(code()).toHaveAccessibleDescription('Digite o código do seu aplicativo autenticador.')
        // the boxes only draw the digits: a screen reader reads the field alone
        const boxes = container.querySelector('[data-input-otp-container] > [aria-hidden="true"]')
        expect(boxes?.children).toHaveLength(6)
        expect(await axe(container)).toHaveNoViolations()
      })

      it('sends the code by itself on the last digit, once', async () => {
        render(<SignInForm secondFactor={boxed} />)
        const user = await toCodeStep()
        await user.type(code(), '12345')
        expect(signIn).toHaveBeenCalledTimes(1)
        await user.type(code(), '6')
        await waitFor(() => expect(push).toHaveBeenCalledWith('/'))
        expect(signIn).toHaveBeenCalledTimes(2)
        expect(signIn.mock.calls[1][1]).toMatchObject({ email: 'ana@example.com', password: 'secret', code: '123456' })
      })

      it('a pasted "123 456" replaces what was typed, and is sent', async () => {
        render(<SignInForm secondFactor={boxed} />)
        const user = await toCodeStep()
        await user.type(code(), '99')
        await user.paste('123 456')
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn).toHaveBeenCalledTimes(2)
        expect(signIn.mock.calls[1][1]).toMatchObject({ code: '123456' })
      })

      it.each(['1234-5678', 'ab12-cd34-ef56'])('never cuts a longer paste into a code (%s)', async (pasted) => {
        render(<SignInForm secondFactor={boxed} />)
        const user = await toCodeStep()
        await user.click(code())
        await user.paste(pasted)
        expect(code()).toHaveValue('')
        expect(signIn).toHaveBeenCalledTimes(1)
      })

      it('an incomplete code is not sent', async () => {
        render(<SignInForm secondFactor={boxed} />)
        const user = await toCodeStep()
        await user.type(code(), '123')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        expect(await screen.findByText('Digite os 6 dígitos do código.')).toBeInTheDocument()
        expect(code()).toHaveAttribute('aria-invalid', 'true')
        expect(code()).toHaveValue('123')
        expect(signIn).toHaveBeenCalledTimes(1)
      })

      it('a wrong code empties the boxes and waits for a whole new code', async () => {
        render(<SignInForm secondFactor={boxed} />)
        const user = await toCodeStep()
        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await user.type(code(), '000000')
        expect(await screen.findByRole('alert')).toHaveTextContent('Código inválido')
        expect(code()).toHaveValue('')
        await waitFor(() => expect(code()).toHaveFocus())
        expect(signIn).toHaveBeenCalledTimes(2)
        await user.type(code(), '123456')
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn).toHaveBeenCalledTimes(3)
      })

      it('the recovery code has no boxes and is only sent by the button', async () => {
        const { container } = render(<SignInForm secondFactor={{ ...boxed, recovery: true }} />)
        const user = await toCodeStep()
        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        expect(container.querySelector('[data-input-otp]')).toBeNull()
        await user.type(screen.getByLabelText('Código de recuperação'), '12345678')
        expect(signIn).toHaveBeenCalledTimes(1)
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await waitFor(() => expect(push).toHaveBeenCalled())
        expect(signIn.mock.calls[1][1]).toMatchObject({ recoveryCode: '12345678' })
      })
    })

    describe('Accessibility', () => {
      it('has no axe violations on the code step, idle, with a field error and with a wrong code', async () => {
        const { container } = render(<SignInForm secondFactor={{ ...mfa, recovery: true }} />)
        const user = await toCodeStep()
        expect(await axe(container)).toHaveNoViolations()

        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await screen.findByText('Campo obrigatório')
        expect(await axe(container)).toHaveNoViolations()

        signIn.mockResolvedValueOnce(fail('mfa_invalid'))
        await user.type(screen.getByLabelText('Código de verificação'), '000000')
        await user.click(screen.getByRole('button', { name: 'Verificar' }))
        await screen.findByRole('alert')
        expect(await axe(container)).toHaveNoViolations()

        await user.click(screen.getByRole('button', { name: 'Usar um código de recuperação' }))
        expect(await axe(container)).toHaveNoViolations()
      })
    })
  })
})
