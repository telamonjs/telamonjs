/**
 * Characterization test for lacuna 11 (see docs/plans catalog): the
 * relationship popover (`PopoverContent`) hardcoded `bg-slate-200` instead
 * of the `bg-popover` design token. Reported symptom: transparent/broken
 * background when this popover renders inside a nested dialog
 * (SplitFormDialog over ViewDialog). `bg-popover` is the token every other
 * popover in the design system relies on (and the class the app's Tailwind
 * build is guaranteed to keep, unlike an ad-hoc `bg-slate-200`), so it's the
 * minimal fix — verified here against the REAL Popover (the global
 * ui-mocks.tsx replacement strips className and would hide this).
 */
import type React from 'react'
import { beforeEach, describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ControllerRenderProps } from 'react-hook-form'
import { Combobox, type IOption } from './combobox'

vi.unmock('../../ui/popover')
vi.unmock('../../ui/command')

const loadOptions = vi.fn(async (_search?: string): Promise<IOption[]> => [
  { value: '1', label: 'Opção 1' },
])

const field: ControllerRenderProps = {
  name: 'relacao',
  value: '',
  onChange: vi.fn(),
  onBlur: vi.fn(),
  ref: vi.fn(),
}

describe('Combobox popover background (lacuna 11)', () => {
  it('uses the bg-popover token, not a hardcoded color', async () => {
    const user = userEvent.setup()
    render(<Combobox field={field} loadOptions={loadOptions} />)

    await user.click(screen.getByRole('combobox'))

    const content = document.querySelector('[data-radix-popper-content-wrapper] > *')
    expect(content).not.toBeNull()
    expect(content).toHaveClass('bg-popover')
    expect(content).not.toHaveClass('bg-slate-200')
  })
})

describe('Combobox closing', () => {
  it('does not reopen when the list closes with the field still empty', async () => {
    const user = userEvent.setup()
    render(<Combobox field={field} loadOptions={loadOptions} />)
    const trigger = screen.getByRole('combobox')

    await user.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    // Escape closes; Radix returns focus to the trigger
    await user.keyboard('{Escape}')
    await new Promise(r => setTimeout(r, 20))
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

})

describe('Combobox opening', () => {
  const setup = (value = '') => {
    render(<Combobox field={{ ...field, value }} loadOptions={loadOptions} />)
    return { user: userEvent.setup(), trigger: screen.getByRole('combobox') }
  }

  it('focus alone does not open it: Tab, nor the initial focus of a dialog', async () => {
    const { user, trigger } = setup()
    await user.tab()
    expect(trigger).toHaveFocus()
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it.each(['{Enter}', ' ', '{ArrowDown}'])('%j opens it', async key => {
    const { user, trigger } = setup()
    await user.tab()
    await user.keyboard(key)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('textbox')).toHaveValue('')
  })

  it('a tap opens it and it stays open (the focus comes after the pointer events on a phone)', () => {
    const { trigger } = setup()
    fireEvent.pointerDown(trigger, { pointerType: 'touch' })
    fireEvent.pointerUp(trigger, { pointerType: 'touch' })
    fireEvent.mouseDown(trigger)
    fireEvent.focus(trigger)
    fireEvent.mouseUp(trigger)
    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('typing on the closed field opens it and searches for all that was typed', async () => {
    const { user, trigger } = setup()
    await user.tab()
    await user.keyboard('op')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('textbox')).toHaveFocus()
    expect(screen.getByRole('textbox')).toHaveValue('op')
    await waitFor(() => expect(loadOptions).toHaveBeenLastCalledWith('op', undefined, undefined))
  })

  it('a value that left the whole list (another `dependsOn` value) is not named by its old label', async () => {
    loadOptions.mockImplementation(async (...args: unknown[]) => (args[2] === 'a' ? [{ value: '1', label: 'Opção 1' }] : []))
    const { rerender } = render(<Combobox field={{ ...field, value: '1' }} loadOptions={loadOptions} dependsOn='a' />)
    expect(await screen.findByText('Opção 1')).toBeInTheDocument()
    rerender(<Combobox field={{ ...field, value: '1' }} loadOptions={loadOptions} dependsOn='b' />)
    expect(await screen.findByText('Escolha uma opção...')).toBeInTheDocument()
  })

  it('Enter picks the first result of the search', async () => {
    loadOptions.mockImplementation(async (search?: string) =>
      [{ value: '1', label: 'Alpha' }, { value: '2', label: 'Beta' }].filter(o => !search || o.label.startsWith(search))
    )
    const { user } = setup()
    await screen.findByText(/Escolha/)
    await user.tab()
    await user.keyboard('B')
    await waitFor(() => expect(screen.getAllByRole('option')).toHaveLength(1))
    await user.keyboard('{Enter}')
    expect(field.onChange).toHaveBeenCalledWith('2')
  })

  describe('Enter before the answer of the search', () => {
    // The answers come when the test says so; the first load (no search) at once
    const answers: Record<string, { resolve: (o: IOption[]) => void; reject: (e: Error) => void }> = {}
    const people = [{ value: '1', label: 'Alpha' }, { value: '2', label: 'Beta' }]
    const start = async (openWith: 'click' | 'typing') => {
      loadOptions.mockImplementation((search?: string) =>
        search ? new Promise((resolve, reject) => (answers[search] = { resolve, reject })) : Promise.resolve(people)
      )
      vi.mocked(field.onChange).mockClear()
      const submit = vi.fn((e: React.FormEvent) => e.preventDefault())
      render(<form onSubmit={submit}><Combobox field={field} loadOptions={loadOptions} /></form>)
      const user = userEvent.setup()
      await screen.findByText(/Escolha/)
      if (openWith === 'click') await user.click(screen.getByRole('combobox'))
      else await user.tab()
      return { user, submit }
    }
    const asked = (search: string) => waitFor(() => expect(answers[search]).toBeDefined())
    beforeEach(() => Object.keys(answers).forEach(k => delete answers[k]))

    it.each(['click', 'typing'] as const)('opened by %s: picks nothing from the old list, then the first result', async openWith => {
      const { user, submit } = await start(openWith)
      await user.keyboard('be{Enter}')
      // the old list is still there, in the debounce
      expect(screen.getAllByRole('option')).toHaveLength(2)
      expect(field.onChange).not.toHaveBeenCalled()
      await asked('be')
      await user.keyboard('{Enter}')
      expect(field.onChange).not.toHaveBeenCalled()
      await act(async () => answers.be!.resolve([people[1]!]))
      await user.keyboard('{Enter}')
      expect(field.onChange).toHaveBeenCalledExactlyOnceWith('2')
      expect(submit).not.toHaveBeenCalled()
    })

    it('an option pointed at with the arrows after typing is the choice of the person', async () => {
      const { user } = await start('click')
      await user.keyboard('be{ArrowDown}{Enter}')
      expect(field.onChange).toHaveBeenCalledExactlyOnceWith('1')
    })

    it('an empty answer and a failed one leave nothing to pick', async () => {
      const { user, submit } = await start('typing')
      await user.keyboard('zz')
      await asked('zz')
      await act(async () => answers.zz!.resolve([]))
      await user.keyboard('{Enter}')
      await user.keyboard('z')
      await asked('zzz')
      await act(async () => answers.zzz!.reject(new Error('offline')))
      expect(screen.getByText(/offline/)).toBeInTheDocument()
      await user.keyboard('{Enter}')
      expect(field.onChange).not.toHaveBeenCalled()
      expect(submit).not.toHaveBeenCalled()
    })

    it('the same character on a list already searched by it keeps its first result', async () => {
      const { user } = await start('typing')
      await user.keyboard('b')
      await asked('b')
      await act(async () => answers.b!.resolve([people[1]!]))
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
      await user.keyboard('b{Enter}')
      expect(field.onChange).toHaveBeenCalledExactlyOnceWith('2')
    })
  })

  it('Enter right after opening keeps the chosen option', async () => {
    loadOptions.mockImplementation(async () => [{ value: '1', label: 'Alpha' }, { value: '2', label: 'Beta' }])
    vi.mocked(field.onChange).mockClear()
    const { user } = setup('2')
    await screen.findByText('Beta')
    await user.tab()
    await user.keyboard('{Enter}{Enter}')
    expect(field.onChange).toHaveBeenCalledWith('2')
  })

  it('a shortcut does not open it', async () => {
    const { user, trigger } = setup()
    await user.tab()
    await user.keyboard('{Control>}c{/Control}{Meta>}c{/Meta}{Tab}')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('a search without the chosen option, closed with Escape, keeps its label on the button', async () => {
    loadOptions.mockImplementation(async (search?: string) => (search ? [] : [{ value: '1', label: 'Opção 1' }]))
    const { user, trigger } = setup('1')
    expect(await screen.findByText('Opção 1')).toBeInTheDocument()
    await user.tab()
    await user.keyboard('x')
    await waitFor(() => expect(loadOptions).toHaveBeenLastCalledWith('x', '1', undefined))
    await user.keyboard('{Escape}')
    await waitFor(() => expect(trigger).toHaveTextContent('Opção 1'))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('Combobox trigger text', () => {
  // `break-all` and not `truncate`: a text that does not wrap makes a column of `auto` width as wide as itself
  it('cuts the placeholder and the chosen label with an ellipsis', async () => {
    const { rerender } = render(<Combobox field={field} loadOptions={loadOptions} placeholder='Choose the customer' />)
    expect(await screen.findByText('Choose the customer')).toHaveClass('line-clamp-1', 'break-all', 'whitespace-normal', 'min-w-0', 'flex-1')
    rerender(<Combobox field={{ ...field, value: '1' }} loadOptions={loadOptions} />)
    expect(await screen.findByText('Opção 1')).toHaveClass('line-clamp-1', 'break-all', 'whitespace-normal', 'min-w-0', 'flex-1')
    expect(screen.getByRole('combobox')).toHaveClass('min-w-0')
  })
})
