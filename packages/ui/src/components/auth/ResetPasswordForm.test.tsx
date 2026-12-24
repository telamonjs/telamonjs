/**
 * ResetPasswordForm against the REAL Button/Input/Label primitives.
 */
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { msg } from '../../i18n/msg'
import { ResetPasswordForm, type ResetPasswordFormResult } from './ResetPasswordForm'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-label')
vi.unmock('@radix-ui/react-slot')

const ok = (): Promise<ResetPasswordFormResult> => Promise.resolve({ success: true })
const fail = (error?: string) => vi.fn((_password: string) => Promise.resolve<ResetPasswordFormResult>({ success: false, error }))

async function submit(password: string, confirm = password) {
  const user = userEvent.setup()
  if (password) await user.type(screen.getByLabelText('Nova senha'), password)
  if (confirm) await user.type(screen.getByLabelText('Confirme a nova senha'), confirm)
  await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
  return user
}

describe('ResetPasswordForm', () => {
  describe('Rendering', () => {
    it('renders two localized new-password fields with the min-length hint', () => {
      render(<ResetPasswordForm onSubmit={ok} />)
      const password = screen.getByLabelText('Nova senha')
      expect(password).toHaveAttribute('type', 'password')
      expect(password).toHaveAttribute('autocomplete', 'new-password')
      expect(password).toHaveAccessibleDescription('Mínimo de 8 caracteres')
      expect(screen.getByLabelText('Confirme a nova senha')).toHaveAttribute('autocomplete', 'new-password')
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    })

    it('takes minLength, description, autoFocus, signInHref and submitClassName', () => {
      render(
        <ResetPasswordForm
          onSubmit={ok}
          minLength={12}
          description='Use letters and numbers'
          autoFocus
          signInHref='/sign-in'
          submitClassName='h-12'
        />
      )
      const password = screen.getByLabelText('Nova senha')
      expect(password).toHaveFocus()
      expect(password).toHaveAccessibleDescription('Mínimo de 12 caracteres Use letters and numbers')
      expect(screen.getByRole('button').className).toContain('h-12')
      expect(screen.getByRole('link', { name: 'Voltar para o login' })).toHaveAttribute('href', '/sign-in')
    })
  })

  describe('submitLabel and renderRules', () => {
    it('submitLabel names the button, also while saving', async () => {
      let resolve!: (v: ResetPasswordFormResult) => void
      render(<ResetPasswordForm onSubmit={() => new Promise((r) => (resolve = r))} submitLabel='Create password' />)
      const user = userEvent.setup()
      await user.type(screen.getByLabelText('Nova senha'), 'new-secret-1')
      await user.type(screen.getByLabelText('Confirme a nova senha'), 'new-secret-1')
      await user.click(screen.getByRole('button', { name: 'Create password' }))
      await waitFor(() => expect(screen.getByRole('button', { name: 'Create password' })).toHaveAttribute('aria-busy', 'true'))
      await act(async () => resolve({ success: true }))
    })

    it('renderRules follows both fields, before the button, and describes the password instead of the hint', async () => {
      const { container } = render(
        <ResetPasswordForm
          onSubmit={ok}
          description='Not an old one'
          renderRules={({ password, confirm }) => (
            <ul>
              <li>{password.length >= 8 ? 'Long enough' : 'Too short'}</li>
              <li>{password !== '' && password === confirm ? 'Both match' : 'No match yet'}</li>
            </ul>
          )}
        />
      )
      const password = screen.getByLabelText('Nova senha')
      expect(screen.queryByText('Mínimo de 8 caracteres')).not.toBeInTheDocument()
      expect(password).toHaveAccessibleDescription('Not an old one Too short No match yet')
      const button = screen.getByRole('button', { name: 'Redefinir senha' })
      expect(screen.getByRole('list').compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()

      const user = userEvent.setup()
      await user.type(password, 'new-secret-1')
      expect(screen.getByText('Long enough')).toBeInTheDocument()
      await user.type(screen.getByLabelText('Confirme a nova senha'), 'new-secret-1')
      expect(password).toHaveAccessibleDescription('Not an old one Long enough Both match')
      expect(await axe(container)).toHaveNoViolations()
    })

    it('minLength is still validated with renderRules', async () => {
      const onSubmit = vi.fn(ok)
      render(<ResetPasswordForm onSubmit={onSubmit} renderRules={() => <p>Rules</p>} />)
      await submit('short')
      expect(await screen.findByText('Senha deve ter no mínimo 8 caracteres')).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })
  })

  describe('Interactions', () => {
    it('calls onSubmit with the password, then shows the success state with the sign-in link', async () => {
      const onSubmit = vi.fn(ok)
      render(<ResetPasswordForm onSubmit={onSubmit} signInHref='/sign-in' />)
      await submit('new-secret-1')
      expect(await screen.findByRole('status')).toHaveTextContent('Sua senha foi redefinida')
      expect(onSubmit).toHaveBeenCalledWith('new-secret-1')
      expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Voltar para o login' })).toHaveAttribute('href', '/sign-in')
    })
  })

  describe('State Management', () => {
    it('validates required, minimum length and that both entries match', async () => {
      const onSubmit = vi.fn(ok)
      render(<ResetPasswordForm onSubmit={onSubmit} />)
      const user = await submit('')
      expect(await screen.findAllByText('Campo obrigatório')).toHaveLength(2)

      await user.type(screen.getByLabelText('Nova senha'), 'short')
      await user.type(screen.getByLabelText('Confirme a nova senha'), 'short')
      await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
      expect(await screen.findByText('Senha deve ter no mínimo 8 caracteres')).toBeInTheDocument()

      await user.clear(screen.getByLabelText('Nova senha'))
      await user.type(screen.getByLabelText('Nova senha'), 'long-enough-1')
      await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
      expect(await screen.findByText('As senhas não conferem')).toBeInTheDocument()
      expect(screen.getByLabelText('Confirme a nova senha')).toHaveAttribute('aria-invalid', 'true')
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('is pending while onSubmit runs', async () => {
      let resolve!: (v: ResetPasswordFormResult) => void
      render(<ResetPasswordForm onSubmit={() => new Promise((r) => (resolve = r))} />)
      await submit('new-secret-1')
      const button = await screen.findByRole('button', { name: /Salvando/ })
      expect(button).toBeDisabled()
      expect(screen.getByLabelText('Nova senha')).toBeDisabled()
      await act(async () => resolve({ success: true }))
      expect(await screen.findByRole('status')).toBeInTheDocument()
    })

    it('an unmapped error code, or none, shows the generic error and keeps the form', async () => {
      render(<ResetPasswordForm onSubmit={fail('weakPassword')} />)
      await submit('new-secret-1')
      expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível redefinir a senha')
      expect(screen.getByLabelText('Nova senha')).toBeEnabled()
    })

    it('errorMessages maps an error code (string, msg() or node)', async () => {
      const { unmount } = render(
        <ResetPasswordForm onSubmit={fail('weakPassword')} errorMessages={{ weakPassword: 'Too easy to guess.' }} />
      )
      await submit('new-secret-1')
      expect(await screen.findByRole('alert')).toHaveTextContent('Too easy to guess.')
      unmount()

      const { unmount: unmount2 } = render(
        <ResetPasswordForm onSubmit={fail('weakPassword')} errorMessages={{ weakPassword: msg('telamonjs.auth.resetError') }} />
      )
      await submit('new-secret-1')
      expect(await screen.findByRole('alert')).not.toHaveTextContent('telamonjs')
      unmount2()

      render(
        <ResetPasswordForm onSubmit={fail('weakPassword')} errorMessages={{ weakPassword: <a href='/rules'>See the rules</a> }} />
      )
      await submit('new-secret-1')
      expect(await screen.findByRole('link', { name: 'See the rules' })).toHaveAttribute('href', '/rules')
    })

    it('a rejection shows the generic error, never its text', async () => {
      render(<ResetPasswordForm onSubmit={() => Promise.reject(new Error('db down'))} />)
      await submit('new-secret-1')
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Não foi possível redefinir a senha')
      expect(alert).not.toHaveTextContent('db down')
    })
  })

  describe('Edge Cases', () => {
    it.each([
      ['invalidToken', 'Este link de redefinição é inválido.'],
      ['expiredToken', 'Este link de redefinição expirou.'],
    ])('token error %s replaces the form with the message, a new-link hint and the sign-in link', async (code, text) => {
      render(<ResetPasswordForm onSubmit={fail(code)} signInHref='/sign-in' />)
      await submit('new-secret-1')
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent(text)
      expect(alert).toHaveTextContent('Solicite um novo link de redefinição')
      expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Voltar para o login' })).toHaveAttribute('href', '/sign-in')
    })

    it('tokenErrorCodes and errorMessages cover an app-specific token code', async () => {
      render(
        <ResetPasswordForm
          onSubmit={fail('usedToken')}
          tokenErrorCodes={['usedToken']}
          errorMessages={{ usedToken: 'This link was already used.' }}
          signInHref='/sign-in'
        />
      )
      await submit('new-secret-1')
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('This link was already used.')
      expect(alert).toHaveTextContent('Solicite um novo link de redefinição')
      expect(screen.queryByLabelText('Nova senha')).not.toBeInTheDocument()
    })

    it('errorClassName styles the alert', async () => {
      render(<ResetPasswordForm onSubmit={fail()} errorClassName='bg-amber-50' />)
      await submit('new-secret-1')
      expect(await screen.findByRole('alert')).toHaveClass('bg-amber-50')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations in the form, error, token-error and success states', async () => {
      const { container, unmount } = render(<ResetPasswordForm onSubmit={ok} signInHref='/sign-in' description='Tip' />)
      expect(await axe(container)).toHaveNoViolations()
      const user = await submit('')
      await screen.findAllByText('Campo obrigatório')
      expect(await axe(container)).toHaveNoViolations()
      await user.type(screen.getByLabelText('Nova senha'), 'new-secret-1')
      await user.type(screen.getByLabelText('Confirme a nova senha'), 'new-secret-1')
      await user.click(screen.getByRole('button', { name: 'Redefinir senha' }))
      await screen.findByRole('status')
      expect(await axe(container)).toHaveNoViolations()
      unmount()

      const { container: c2 } = render(<ResetPasswordForm onSubmit={fail('expiredToken')} signInHref='/sign-in' />)
      await submit('new-secret-1')
      await screen.findByRole('alert')
      expect(await axe(c2)).toHaveNoViolations()
    })

    it('links field errors to their inputs via aria-describedby', async () => {
      render(<ResetPasswordForm onSubmit={ok} />)
      await submit('long-enough-1', 'different-1')
      await screen.findByText('As senhas não conferem')
      expect(screen.getByLabelText('Confirme a nova senha')).toHaveAccessibleDescription('As senhas não conferem')
    })
  })
})
