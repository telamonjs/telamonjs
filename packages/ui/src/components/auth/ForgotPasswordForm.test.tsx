/**
 * ForgotPasswordForm against the REAL Button/Input/Label primitives.
 */
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { ForgotPasswordForm } from './ForgotPasswordForm'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-label')
vi.unmock('@radix-ui/react-slot')

async function submit(email: string) {
  const user = userEvent.setup()
  if (email) await user.type(screen.getByLabelText('E-mail'), email)
  await user.click(screen.getByRole('button', { name: 'Enviar link de redefinição' }))
  return user
}

describe('ForgotPasswordForm', () => {
  describe('Rendering', () => {
    it('renders a localized email field and submit button', () => {
      render(<ForgotPasswordForm onSubmit={vi.fn()} />)
      const email = screen.getByLabelText('E-mail')
      expect(email).toHaveAttribute('type', 'email')
      expect(email).toHaveAttribute('autocomplete', 'email')
      expect(screen.queryByRole('link')).not.toBeInTheDocument()
    })

    it('takes emailPlaceholder, autoFocus and submitClassName', () => {
      render(<ForgotPasswordForm onSubmit={vi.fn()} emailPlaceholder='you@example.com' autoFocus submitClassName='h-12' />)
      const email = screen.getByLabelText('E-mail')
      expect(email).toHaveAttribute('placeholder', 'you@example.com')
      expect(email).toHaveFocus()
      expect(screen.getByRole('button').className).toContain('h-12')
    })

    it('accepts an onSubmit that resolves a value (e.g. a server action result)', async () => {
      const onSubmit = async (_email: string) => ({ success: true })
      render(<ForgotPasswordForm onSubmit={onSubmit} />)
      expect(screen.getByLabelText('E-mail')).toBeInTheDocument()
    })

    it('defaultEmail fills the field, which is still validated and editable', async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined)
      render(<ForgotPasswordForm onSubmit={onSubmit} defaultEmail='ana@example.com' />)
      expect(screen.getByLabelText('E-mail')).toHaveValue('ana@example.com')
      await submit('.org')
      expect(await screen.findByRole('status')).toBeInTheDocument()
      expect(onSubmit).toHaveBeenCalledWith('ana@example.com.org')
    })

    it('submitLabel names the button, also while sending', async () => {
      let resolve!: () => void
      const onSubmit = () => new Promise<void>((r) => (resolve = r))
      render(<ForgotPasswordForm onSubmit={onSubmit} defaultEmail='ana@example.com' submitLabel='Send code' />)
      await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
      await waitFor(() => expect(screen.getByRole('button', { name: 'Send code' })).toHaveAttribute('aria-busy', 'true'))
      await act(async () => resolve())
    })

    it('renders the back-to-sign-in link only with signInHref', () => {
      render(<ForgotPasswordForm onSubmit={vi.fn()} signInHref='/sign-in' />)
      expect(screen.getByRole('link', { name: 'Voltar para o login' })).toHaveAttribute('href', '/sign-in')
    })
  })

  describe('Interactions', () => {
    it('calls onSubmit with the trimmed email, then shows the neutral success message', async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined)
      render(<ForgotPasswordForm onSubmit={onSubmit} signInHref='/sign-in' />)
      await submit('  ana@example.com ')
      expect(await screen.findByRole('status')).toHaveTextContent('Se o e-mail estiver cadastrado')
      expect(onSubmit).toHaveBeenCalledWith('ana@example.com')
      expect(screen.queryByLabelText('E-mail')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Voltar para o login' })).toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('validates required and email format before calling onSubmit', async () => {
      const onSubmit = vi.fn()
      render(<ForgotPasswordForm onSubmit={onSubmit} />)
      const user = await submit('')
      expect(await screen.findByText('Campo obrigatório')).toBeInTheDocument()
      await user.type(screen.getByLabelText('E-mail'), 'nope')
      await user.click(screen.getByRole('button', { name: 'Enviar link de redefinição' }))
      expect(await screen.findByText('E-mail inválido')).toBeInTheDocument()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it('is pending while onSubmit runs', async () => {
      let resolve!: () => void
      render(<ForgotPasswordForm onSubmit={() => new Promise<void>((r) => (resolve = r))} />)
      await submit('ana@example.com')
      const button = await screen.findByRole('button', { name: /Enviando/ })
      expect(button).toBeDisabled()
      expect(screen.getByLabelText('E-mail')).toBeDisabled()
      await act(async () => resolve())
      expect(await screen.findByRole('status')).toBeInTheDocument()
    })

    it('a rejection shows a generic error (never the backend text) and keeps the form', async () => {
      const onSubmit = vi.fn().mockRejectedValue(new Error('No account for ana@example.com'))
      render(<ForgotPasswordForm onSubmit={onSubmit} />)
      await submit('ana@example.com')
      const alert = await screen.findByRole('alert')
      expect(alert).toHaveTextContent('Não foi possível enviar o link')
      expect(alert).not.toHaveTextContent('No account')
      expect(screen.getByLabelText('E-mail')).toBeEnabled()
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations in the form, error and success states', async () => {
      const onSubmit = vi.fn().mockResolvedValue(undefined)
      const { container } = render(<ForgotPasswordForm onSubmit={onSubmit} signInHref='/sign-in' />)
      expect(await axe(container)).toHaveNoViolations()
      const user = await submit('')
      await screen.findByText('Campo obrigatório')
      expect(await axe(container)).toHaveNoViolations()
      await user.type(screen.getByLabelText('E-mail'), 'ana@example.com')
      await user.click(screen.getByRole('button', { name: 'Enviar link de redefinição' }))
      await screen.findByRole('status')
      expect(await axe(container)).toHaveNoViolations()
    })
  })

  describe('description', () => {
    it('renders helper text under the field and describes the input with it', () => {
      render(<ForgotPasswordForm onSubmit={vi.fn()} description='The link is valid for 1 hour' />)
      const help = screen.getByText('The link is valid for 1 hour')
      expect(screen.getByLabelText('E-mail')).toHaveAttribute('aria-describedby', help.id)
    })

    it('has no axe violations with a description', async () => {
      const { container } = render(<ForgotPasswordForm onSubmit={vi.fn()} description='The link is valid for 1 hour' />)
      expect(await axe(container)).toHaveNoViolations()
    })
  })

  describe('errorMessage', () => {
    it('shows the text errorMessage returns for the rejection (e.g. a throttle)', async () => {
      const errorMessage = vi.fn((e: unknown) => (e instanceof Error && e.message === 'throttled' ? 'Try again in 1 minute' : undefined))
      render(<ForgotPasswordForm onSubmit={vi.fn().mockRejectedValue(new Error('throttled'))} errorMessage={errorMessage} />)
      await submit('ana@example.com')
      expect(await screen.findByRole('alert')).toHaveTextContent('Try again in 1 minute')
      expect(errorMessage).toHaveBeenCalledWith(new Error('throttled'))
    })

    it('falls back to the generic error when errorMessage returns undefined, and never leaks without it', async () => {
      const { unmount } = render(
        <ForgotPasswordForm onSubmit={vi.fn().mockRejectedValue(new Error('db down'))} errorMessage={() => undefined} />
      )
      await submit('ana@example.com')
      expect(await screen.findByRole('alert')).not.toHaveTextContent('db down')
      const generic = screen.getByRole('alert').textContent
      unmount()
      render(<ForgotPasswordForm onSubmit={vi.fn().mockRejectedValue(new Error('db down'))} />)
      await submit('ana@example.com')
      expect(await screen.findByRole('alert')).toHaveTextContent(generic ?? '')
    })
  })
})
