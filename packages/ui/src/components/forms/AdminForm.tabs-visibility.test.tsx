/** `useTabs`: a tab with nothing to show goes away, as a step of the wizard does. */
import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { withAppMessages } from '../../test/intl'
import type { FormSection } from '../../types/forms/admin-form'
import type { AdminFormProps } from './AdminForm'
import { AdminForm } from './AdminForm'

vi.unmock('../../ui/switch')
vi.unmock('../../ui/label')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')

const sections: FormSection[] = [
  { label: 'Order', fields: [{ name: 'code', label: 'Code', type: 'text' }, { name: 'ships', label: 'Ships', type: 'boolean' }] },
  { label: 'Shipping', visibleWhen: v => v.ships === true, fields: [{ name: 'address', label: 'Address', type: 'text' }] },
  { label: 'Notes', fields: [{ name: 'notes', label: 'Notes', type: 'text', visibleWhen: v => v.code !== 'X' }] },
  { label: 'History', fields: [{ name: 'log', label: 'Log', type: 'text', editOnly: true }] },
]
const onSubmitValues = vi.fn(async () => ({ success: true }))
const show = (props: Partial<AdminFormProps<Record<string, unknown>>> = {}) =>
  render(<AdminForm sections={sections} useTabs onSubmitValues={onSubmitValues} onSuccess={() => {}} {...props} />, {
    wrapper: withAppMessages({}),
  })
const tabs = () => screen.getAllByRole('tab').map(tab => tab.textContent)
const active = () => screen.getByRole('tab', { selected: true }).textContent

describe('tabs that follow visibleWhen', () => {
  it('a tab hidden by its section, by all of its fields or by `editOnly` is gone, and comes back', async () => {
    const { unmount } = show()
    expect(tabs()).toEqual(['Order', 'Notes'])
    await userEvent.click(screen.getByRole('switch'))
    expect(tabs()).toEqual(['Order', 'Shipping', 'Notes'])
    await userEvent.type(screen.getByRole('textbox'), 'X')
    expect(tabs()).toEqual(['Order', 'Shipping'])
    await userEvent.type(screen.getByRole('textbox'), '1')
    expect(tabs()).toEqual(['Order', 'Shipping', 'Notes'])
    expect(active()).toBe('Order')
    unmount()
    show({ id: '1' })
    expect(tabs()).toEqual(['Order', 'Notes', 'History'])
  })

  it('the steps, the dots and Next count what is on screen', async () => {
    show()
    expect(screen.getByRole('status', { name: 'Tab 1 of 2' }).children).toHaveLength(2)
    await userEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(active()).toBe('Notes')
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }))
    expect(active()).toBe('Order')
  })

  it('the first visible tab takes over when the active one goes, and keeps the place when it comes back', async () => {
    let set: (name: string, value: unknown) => void = () => {}
    show({ data: { ships: true }, activeTab: '1', onFieldChange: p => { set = p.setValue } })
    expect(active()).toBe('Shipping')
    await userEvent.type(screen.getByRole('textbox'), 'a')
    act(() => set('ships', false))
    expect(active()).toBe('Order')
    expect(screen.getByLabelText('Code')).toBeInTheDocument()
    act(() => set('ships', true))
    expect(tabs()).toContain('Shipping')
    expect(active()).toBe('Order')
  })

  it('the first tab may be hidden from the start', () => {
    show({ sections: [sections[1], sections[0], sections[2]] })
    expect(active()).toBe('Order')
  })

  it('an error opens the first visible tab that has it, never a hidden one', async () => {
    onSubmitValues.mockClear()
    // the same name in a hidden tab, and in the one on screen
    const twice: FormSection[] = [
      sections[0],
      { label: 'Abroad', visibleWhen: v => v.ships === true, fields: [{ name: 'to.zip', label: 'Zip', type: 'text' }] },
      { label: 'Home', fields: [{ name: 'to.zip', label: 'Zip', type: 'text' }] },
    ]
    show({ sections: twice, validation: z.object({ to: z.object({ zip: z.string().min(1, 'Required') }) }) })
    await userEvent.click(screen.getByTestId('form-submit-button'))
    await waitFor(() => expect(active()).toBe('Home'))
    expect(onSubmitValues).not.toHaveBeenCalled()
  })
})
