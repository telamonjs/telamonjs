import { useState } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'
import type { AxeMatchers } from 'vitest-axe/matchers'
import { ViewDialog, type ViewDialogProps } from './view-dialog'
import { ViewPortalDialog, type ViewPortalSection } from './view-portal-dialog'

expect.extend(axeMatchers as unknown as Parameters<typeof expect.extend>[0])
declare module 'vitest' {
  interface Assertion extends AxeMatchers {}
}

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')

let mockIsMobile = false
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))

interface Order extends Record<string, unknown> {
  id: string
  code: string
}

const IDS = ['1', '2', '3']
const get = async (id: string): Promise<Order> => ({ id, code: `Order ${id}` })

const previous = () => screen.getByRole('button', { name: 'Registro anterior' })
const next = () => screen.getByRole('button', { name: 'Próximo registro' })
const title = (name: string) => screen.findByRole('dialog', { name })

/** Walks `IDS` like the list does */
function useWalk() {
  const [id, setId] = useState('1')
  const at = IDS.indexOf(id)
  return {
    id,
    navigation: {
      onPrevious: at > 0 ? () => setId(IDS[at - 1]) : undefined,
      onNext: at < IDS.length - 1 ? () => setId(IDS[at + 1]) : undefined,
    },
  }
}

function Harness(props: Partial<ViewDialogProps<Order>>) {
  return (
    <ViewDialog<Order>
      {...useWalk()}
      open
      onOpenChange={vi.fn()}
      fetchAction={get}
      title={o => o.code}
      renderContent={o => (
        <label>
          note <input defaultValue={o.code} />
        </label>
      )}
      {...props}
    />
  )
}

beforeEach(() => {
  mockIsMobile = false
})

describe('ViewDialog navigation', () => {
  describe('Rendering', () => {
    it('has no buttons without `navigation`', async () => {
      render(<Harness navigation={undefined} />)
      await title('Order 1')
      expect(screen.queryByRole('button', { name: 'Próximo registro' })).toBeNull()
    })

    it('marks the side with no neighbour as disabled, still focusable', async () => {
      render(<Harness />)
      await title('Order 1')
      expect(previous()).toHaveAttribute('aria-disabled', 'true')
      expect(previous()).not.toBeDisabled()
      expect(next()).not.toHaveAttribute('aria-disabled')
    })

    it('opens with the focus where it was without the buttons', async () => {
      render(<Harness renderContent={() => 'text'} />)
      await title('Order 1')
      expect(previous()).not.toHaveFocus()
      expect(next()).not.toHaveFocus()
    })

    it('has 44 px targets on a phone', async () => {
      mockIsMobile = true
      render(<Harness />)
      await title('Order 1')
      expect(next()).toHaveClass('h-11', 'w-11')
      expect(previous()).toHaveClass('h-11', 'w-11')
    })
  })

  it.each([{ headerConfig: { icon: 'User', title: (o: Order) => o.code } }, {}])(
    'on a phone the header actions leave the title its line (%#)',
    async props => {
      mockIsMobile = true
      render(<Harness {...props} actions={<button type='button'>Open record</button>} />)
      await title('Order 1')
      const slot = screen.getByRole('button', { name: 'Open record' }).parentElement
      expect(slot).toHaveAttribute('data-slot', 'dialog-header-actions')
      expect(slot).toHaveClass('mt-2', 'flex-wrap')
    }
  )

  describe('Interactions', () => {
    it('walks the records, keeps the focus on the button used and announces the title', async () => {
      const user = userEvent.setup()
      render(<Harness />)
      await title('Order 1')
      expect(screen.getByRole('status')).toBeEmptyDOMElement()

      const button = next()
      await user.click(button)
      await title('Order 2')
      expect(screen.getByRole('status')).toHaveTextContent('Order 2')
      // the content is the new record's, not the old one's with its state
      expect(screen.getByLabelText('note')).toHaveValue('Order 2')

      await user.click(button)
      await title('Order 3')
      expect(button).toHaveAttribute('aria-disabled', 'true')
      expect(button).toHaveFocus()
      await user.click(button)
      expect(await title('Order 3')).toBeInTheDocument()
    })

    it('Alt+arrow walks, except from a field', async () => {
      render(<Harness />)
      const dialog = await title('Order 1')
      fireEvent.keyDown(screen.getByLabelText('note'), { key: 'ArrowDown', altKey: true })
      fireEvent.keyDown(dialog, { key: 'ArrowDown' })
      expect(next()).not.toHaveFocus()

      fireEvent.keyDown(dialog, { key: 'ArrowDown', altKey: true })
      await title('Order 2')
      expect(next()).toHaveFocus()
      fireEvent.keyDown(next(), { key: 'ArrowUp', altKey: true })
      await title('Order 1')
      expect(previous()).toHaveFocus()
    })
  })

  describe('State Management', () => {
    it('keeps the record on screen, inert, until the next one arrives', async () => {
      let answer = (_: Order) => {}
      const fetchAction = vi.fn((id: string) =>
        id === '1' ? get(id) : new Promise<Order>(resolve => (answer = resolve))
      )
      const onEdit = vi.fn()
      render(<Harness fetchAction={fetchAction} onEdit={onEdit} />)
      await title('Order 1')
      fireEvent.click(next())
      await waitFor(() => expect(fetchAction).toHaveBeenCalledWith('2'))
      expect(screen.getByLabelText('note').closest('[inert]')).not.toBeNull()
      expect(screen.getByTestId('view-dialog-edit-button').closest('[inert]')).not.toBeNull()
      expect(screen.getByRole('status')).toBeEmptyDOMElement()

      answer({ id: '2', code: 'Order 2' })
      await title('Order 2')
      expect(screen.getByLabelText('note').closest('[inert]')).toBeNull()
    })

    it('ignores the late answer of a record already left', async () => {
      const answers: Record<string, (o: Order) => void> = {}
      const fetchAction = (id: string) =>
        id === '1' ? get(id) : new Promise<Order>(resolve => (answers[id] = resolve))
      render(<Harness fetchAction={fetchAction} />)
      await title('Order 1')
      fireEvent.click(next())
      await waitFor(() => expect(answers['2']).toBeDefined())
      fireEvent.click(next())
      await waitFor(() => expect(answers['3']).toBeDefined())
      answers['3']({ id: '3', code: 'Order 3' })
      await title('Order 3')
      answers['2']({ id: '2', code: 'Order 2' })
      await new Promise(r => setTimeout(r, 20))
      expect(await title('Order 3')).toBeInTheDocument()
    })

    it('a record that fails keeps the buttons and the focus', async () => {
      const fetchAction = (id: string) =>
        id === '2' ? Promise.reject(new Error('Broken')) : get(id)
      render(<Harness fetchAction={fetchAction} />)
      await title('Order 1')
      const button = next()
      fireEvent.click(button)
      await screen.findByText('Broken')
      expect(button).toHaveFocus()
      fireEvent.click(button)
      await title('Order 3')
      expect(button).toHaveFocus()
    })
  })

  describe('Accessibility', () => {
    it.each([false, true])('has no axe violations (phone: %s)', async mobile => {
      mockIsMobile = mobile
      render(<Harness />)
      expect(await axe(await title('Order 1'))).toHaveNoViolations()
    })
  })
})

describe('ViewPortalDialog navigation', () => {
  const sections = (o: Order): ViewPortalSection[] => [
    { value: 'main', label: 'Main', content: <p>main of {o.code}</p> },
    ...(o.id === '3'
      ? []
      : [
          {
            value: 'items',
            label: 'Items',
            content: (
              <label>
                note <input defaultValue={o.code} />
              </label>
            ),
            edit: { fields: [{ name: 'code', label: 'Code', type: 'text' as const }] },
          },
        ]),
  ]

  function Portal() {
    return (
      <ViewPortalDialog<Order>
        {...useWalk()}
        open
        onOpenChange={vi.fn()}
        fetchAction={get}
        title={o => o.code}
        sections={sections}
        onSaveSection={vi.fn()}
      />
    )
  }

  it('keeps the open section while the next record has it', async () => {
    render(<Portal />)
    await title('Order 1')
    fireEvent.click(screen.getByTestId('content-portal-item-items'))
    expect(screen.getByLabelText('note')).toHaveValue('Order 1')
    fireEvent.click(next())
    await title('Order 2')
    expect(screen.getByLabelText('note')).toHaveValue('Order 2')
    fireEvent.click(next())
    await title('Order 3')
    expect(screen.queryByLabelText('note')).toBeNull()
    expect(screen.getByTestId('content-portal-item-main')).toBeVisible()
  })

  it('asks before leaving a section with unsaved changes', async () => {
    const user = userEvent.setup()
    render(<Portal />)
    await title('Order 1')
    await user.click(screen.getByTestId('content-portal-item-items'))
    await user.click(screen.getByTestId('content-portal-edit-items'))
    await user.type(await screen.findByLabelText(/Code/), ' x')
    await user.click(next())
    const ask = await screen.findByRole('alertdialog')
    await user.click(within(ask).getByRole('button', { name: /Continuar|Ficar|Permanecer/ }))
    await title('Order 1')
    expect(screen.getByLabelText(/Code/)).toHaveValue('Order 1 x')
    await waitFor(() => expect(next()).toHaveFocus())

    await user.click(next())
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: /Descartar|Sair/ })
    )
    await title('Order 2')
    expect(screen.getByLabelText('note')).toHaveValue('Order 2')
    await waitFor(() => expect(next()).toHaveFocus())
  })
})
