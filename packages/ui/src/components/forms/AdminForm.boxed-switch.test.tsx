/** `boxed` of a `boolean` field: the label, the description and the switch in one box that is clicked as a whole. */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { describe, expect, it, vi } from 'vitest'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { withAppMessages } from '../../test/intl'
import type { FormField } from '../../types/forms/admin-form'
import { AdminForm } from './AdminForm'

vi.unmock('../../ui/switch')
vi.unmock('../../ui/label')
vi.unmock('../../ui/button')

const active: FormField = { name: 'active', label: 'Active', type: 'boolean', description: 'Shows up in the store' }
const show = (field: FormField, wrap: (node: ReactNode) => ReactNode = node => node) =>
  render(<>{wrap(<AdminForm fields={[field]} onSubmitValues={async () => ({ success: true })} />)}</>, {
    wrapper: withAppMessages({}),
  })
const control = () => screen.getByRole('switch', { name: 'Active' })
const box = () => control().closest('label')

describe('boxed switch', () => {
  it('without the option the label stays above and there is no box', () => {
    show(active)
    expect(box()).toBeNull()
    expect(control()).toHaveAccessibleDescription('Shows up in the store')
  })

  it('a click anywhere in the box toggles it once', async () => {
    show({ ...active, boxed: true })
    expect(screen.getAllByText('Active')).toHaveLength(1)
    expect(box()).toContainElement(screen.getByText('Active'))
    await userEvent.click(screen.getByText('Shows up in the store'))
    expect(control()).toBeChecked()
    await userEvent.click(control())
    expect(control()).not.toBeChecked()
  })

  it('is one control, named by the label and described by the description', async () => {
    const { container } = show({ ...active, boxed: true, required: true })
    expect(screen.getAllByRole('switch')).toEqual([control()])
    expect(control()).toHaveAccessibleDescription('Shows up in the store')
    expect((await axe(container)).violations).toEqual([])
  })

  it('a read-only one does not toggle', async () => {
    show({ ...active, boxed: true, readOnly: true })
    await userEvent.click(screen.getByText('Active'))
    expect(control()).not.toBeChecked()
  })

  it('the app may box every switch, and a field say no', () => {
    const inApp = (node: ReactNode) => <DialogDefaultsProvider boxedSwitches>{node}</DialogDefaultsProvider>
    const { unmount } = show(active, inApp)
    expect(box()).not.toBeNull()
    unmount()
    show({ ...active, boxed: false }, inApp)
    expect(box()).toBeNull()
  })
})
