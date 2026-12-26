/** `description` of a field as a function of the form's values. */
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { msg } from '../../i18n/msg'
import { withAppMessages } from '../../test/intl'
import type { FormField } from '../../types/forms/admin-form'
import { AdminForm } from './AdminForm'
import { BaseForm } from './BaseForm'
import { WizardForm } from './WizardForm'
import { ZustandForm } from './ZustandForm'

vi.unmock('../../ui/switch')
vi.unmock('../../ui/label')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')

const other = vi.fn()
const Other = ({ id }: { id: string }) => {
  other(id)
  return <i />
}
const fields: FormField[] = [
  { name: 'code', label: 'Code', type: 'text' },
  {
    name: 'total',
    label: 'Total',
    type: 'text',
    description: v => (v.code ? msg('orders.about', { code: String(v.code) }) : undefined),
  },
  { name: 'active', label: 'Active', type: 'boolean', description: v => (v.code ? `Shows ${String(v.code)}` : 'Shows nothing') },
  { name: 'other', label: 'Other', type: 'component', Component: Other },
]
const wrapper = withAppMessages({ orders: { about: 'Total of the order {code}' } })
const type = (label: string, text: string) => userEvent.type(screen.getByRole('textbox', { name: label }), text)
beforeEach(() => other.mockClear())

describe('description as a function of the values', () => {
  it('follows the values, `aria-describedby` included, and no other field renders again', async () => {
    render(<AdminForm fields={fields} onSubmitValues={async () => ({ success: true })} />, { wrapper })
    const total = screen.getByRole('textbox', { name: 'Total' })
    expect(total).not.toHaveAttribute('aria-describedby')
    expect(screen.getByRole('switch')).toHaveAccessibleDescription('Shows nothing')
    // the first change also turns the form dirty, which renders all of it once
    await type('Code', 'A')
    other.mockClear()
    await type('Code', '-1')
    expect(other).not.toHaveBeenCalled()
    expect(total).toHaveAccessibleDescription('Total of the order A-1')
    expect(screen.getByRole('switch')).toHaveAccessibleDescription('Shows A-1')
  })

  it('works with rows, and with visibleWhen', async () => {
    const hidden: FormField = { ...fields[1]!, visibleWhen: v => v.code !== 'X' }
    render(<AdminForm sections={[{ label: 'Order', fields: [[fields[0]!, hidden]] }]} onSubmitValues={async () => ({ success: true })} />, { wrapper })
    await type('Code', 'X')
    expect(screen.queryByRole('textbox', { name: 'Total' })).toBeNull()
    await type('Code', '1')
    expect(screen.getByRole('textbox', { name: 'Total' })).toHaveAccessibleDescription('Total of the order X1')
  })

  it.each([
    ['BaseForm', <BaseForm key='b' fields={fields} hideDefaultButtons />],
    ['WizardForm', <WizardForm key='w' steps={[{ id: 's', title: 'S', sections: [{ label: 'Order', fields }] }]} onSubmit={async () => {}} />],
    ['ZustandForm', <ZustandForm key='z' formId='orders' sections={[{ label: 'Order', fields }]} />],
  ])('also in %s', async (_, form) => {
    render(form, { wrapper })
    await type('Code', 'A')
    expect(screen.getByRole('switch')).toHaveAccessibleDescription('Shows A')
  })
})
