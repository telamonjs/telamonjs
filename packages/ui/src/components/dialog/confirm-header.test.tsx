/** The tinted header of a confirmation, against the real AlertDialog. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { ConfirmActionDialog, type ConfirmActionDialogProps } from './confirm-action-dialog'

vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-label')

const Tinted = ({ children }: { children: React.ReactNode }) => (
  <DialogDefaultsProvider confirmHeader='tinted'>{children}</DialogDefaultsProvider>
)
const show = (props: Partial<ConfirmActionDialogProps> = {}, wrapper?: typeof Tinted) => {
  const onOpenChange = vi.fn()
  const utils = render(
    <ConfirmActionDialog open onOpenChange={onOpenChange} title='Cancel the order?' onConfirm={vi.fn()} {...props} />,
    { wrapper }
  )
  return { ...utils, onOpenChange }
}
const band = () => screen.getByRole('alertdialog').querySelector<HTMLElement>('[data-slot=confirm-header]')
/** lucide-react is mocked: the icon says its name */
const iconName = () => circle().querySelector('svg')!.getAttribute('data-icon')
const circle = () => band()!.querySelector('.rounded-full')!

describe('ConfirmActionDialog header', () => {
  describe('Rendering', () => {
    it('is plain without an icon and without the app default', () => {
      show()
      expect(band()).toBeNull()
      expect(screen.queryByRole('button', { name: 'Fechar' })).toBeNull()
    })

    it.each([
      ['destructive', 'bg-red-600', 'bg-red-50'],
      ['success', 'bg-green-600', 'bg-green-50'],
      ['default', 'bg-blue-600', 'bg-blue-50'],
    ] as const)('an icon turns it on, in the color of the variant %s', (variant, icon, tint) => {
      show({ icon: 'Truck', variant })
      expect(circle()).toHaveClass(icon)
      expect(band()).toHaveClass(tint, 'dark:bg-card')
      expect(iconName()).toBe('Truck')
    })

    it('iconColor changes the header, never the button', () => {
      show({ icon: 'Truck', variant: 'destructive', iconColor: 'amber' })
      expect(circle()).toHaveClass('bg-amber-600')
      expect(screen.getByTestId('modal-confirm')).toHaveClass('bg-red-500')
    })

    it('has the title and the subtitle in it, and the description below', () => {
      show({ icon: 'Truck', subtitle: 'Order A-12', description: 'The customer is told.' })
      expect(within(band()!).getByRole('heading', { name: 'Cancel the order?' })).toBeInTheDocument()
      expect(band()).toHaveTextContent('Order A-12')
      expect(band()).not.toHaveTextContent('The customer is told.')
      expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription(/Order A-12.*The customer is told\./)
    })

    it('a subtitle also shows in the plain look', () => {
      show({ subtitle: 'Order A-12' })
      expect(band()).toBeNull()
      expect(screen.getByRole('alertdialog')).toHaveAccessibleDescription('Order A-12')
    })
  })

  describe('App default', () => {
    it.each([
      ['destructive', 'AlertTriangle'],
      ['success', 'CheckCircle'],
      ['default', 'HelpCircle'],
    ] as const)('the provider turns it on with the icon of %s', (variant, icon) => {
      show({ variant }, Tinted)
      expect(iconName()).toBe(icon)
    })

    it('an icon of its own wins, and null leaves this one plain', () => {
      const { unmount } = show({ icon: 'Truck' }, Tinted)
      expect(iconName()).toBe('Truck')
      unmount()
      show({ icon: null }, Tinted)
      expect(band()).toBeNull()
    })

    it('a nested provider keeps the outer value, or sets its own', () => {
      const nested = (confirmHeader?: 'plain') => ({ children }: { children: React.ReactNode }) => (
        <Tinted><DialogDefaultsProvider confirmHeader={confirmHeader}>{children}</DialogDefaultsProvider></Tinted>
      )
      const { unmount } = show({}, nested())
      expect(band()).not.toBeNull()
      unmount()
      show({}, nested('plain'))
      expect(band()).toBeNull()
    })
  })

  describe('Interactions', () => {
    it('the close button closes, and the focus starts on Cancel', async () => {
      const { onOpenChange } = show({ icon: 'Truck' })
      await waitFor(() => expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus())
      await userEvent.click(screen.getByRole('button', { name: 'Fechar' }))
      expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    })

    it('with inputs the focus starts on the first one', async () => {
      show({ icon: 'Truck', inputs: [{ name: 'code', label: 'Code', type: 'text' }] })
      await waitFor(() => expect(screen.getByLabelText('Code')).toHaveFocus())
    })

    it('the close button is off while pending', () => {
      const { onOpenChange } = show({ icon: 'Truck', pending: true })
      expect(screen.getByRole('button', { name: 'Fechar' })).toBeDisabled()
      fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
      expect(onOpenChange).not.toHaveBeenCalled()
    })
  })

  it('has no axe violations', async () => {
    const { baseElement } = show({
      icon: 'Truck',
      subtitle: 'Order A-12',
      description: 'The customer is told.',
      inputs: [{ name: 'code', label: 'Code', type: 'text' }],
    })
    expect((await axe(baseElement)).violations).toEqual([])
  })
})
