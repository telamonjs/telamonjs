/** A click on the label above a field goes to the field, whatever its type, and only to that one */
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { fieldRegistry, type FieldType } from '../../field-system/field-registry'
import type { FormField } from '../../types/forms/admin-form'
import { AdminForm } from './AdminForm'
import { WizardForm } from './WizardForm'
import { ZustandForm } from './ZustandForm'

vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/label')
vi.unmock('../../ui/textarea')
vi.unmock('../../ui/switch')
vi.unmock('../../ui/checkbox')
vi.unmock('../../ui/popover')
vi.unmock('../../ui/radio-group')
vi.unmock('@radix-ui/react-slot')
vi.unmock('@radix-ui/react-popover')
vi.unmock('@radix-ui/react-switch')
vi.unmock('@radix-ui/react-label')
beforeAll(() => {
  Range.prototype.getClientRects ??= () => Object.assign([], { item: () => null }) as unknown as DOMRectList
})

const fieldOf = (type: FieldType, name = 'place') =>
  ({
    name,
    label: 'Place',
    type,
    loadField: async () => [{ value: 'a', label: 'A' }, { value: 'b', label: 'B' }],
    Component: () => <input aria-label='Place' />,
  }) as unknown as FormField
const send = async () => ({ success: true as const })
const label = (inside: HTMLElement = document.body) => within(inside).getByText('Place', { selector: 'label' })
const TYPES = (Object.keys(fieldRegistry) as FieldType[]).filter(
  // No label, nothing on screen, a whole screen of its own; the label of `file` opens the files
  type => !['space', 'hidden', 'image', 'crud', 'wizard', 'file'].includes(type)
)

describe('the label above a field', () => {
  it.each(TYPES)('%s: focuses it, with its name', async type => {
    render(<AdminForm fields={[fieldOf(type)]} onSubmitValues={send} />)
    if (type === 'richtext') await screen.findByRole('textbox', undefined, { timeout: 5000 })
    if (type === 'radio') await screen.findAllByRole('radio')
    if (type === 'relationship') await waitFor(() => expect(screen.getByRole('combobox')).toBeEnabled())
    await userEvent.click(label())
    const box = label().parentElement!
    expect(document.activeElement).not.toBe(document.body)
    expect(box).toContainElement(document.activeElement as HTMLElement)
    if (type === 'radio') expect(screen.getByRole('radiogroup')).toHaveAccessibleName('Place')
    // The range picker does not take a name yet
    else if (type !== 'daterange') expect(document.activeElement).toHaveAccessibleName(/^Place/)
  })

  it('does not press what it goes to', async () => {
    render(<AdminForm fields={[fieldOf('boolean')]} onSubmitValues={send} />)
    await userEvent.click(label())
    expect(screen.getByRole('switch')).toHaveFocus()
    expect(screen.getByRole('switch')).not.toBeChecked()
  })

  it('stays in its own form when another has a field of the same name', async () => {
    render(
      <>
        <AdminForm fields={[fieldOf('text')]} onSubmitValues={send} />
        <section aria-label='second'><AdminForm fields={[fieldOf('text')]} onSubmitValues={send} /></section>
      </>
    )
    const second = screen.getByRole('region', { name: 'second' })
    await userEvent.click(label(second))
    expect(second).toContainElement(document.activeElement as HTMLElement)
  })

  it('goes to the chosen option of a radio', async () => {
    render(<AdminForm fields={[fieldOf('radio')]} data={{ place: 'b' }} onSubmitValues={send} />)
    await screen.findAllByRole('radio')
    await userEvent.click(label())
    expect(screen.getByRole('radio', { name: 'B' })).toHaveFocus()
  })

  it.each([
    ['WizardForm', () => <WizardForm steps={[{ id: 'a', title: 'A', sections: [{ label: 'A', fields: [fieldOf('text')] }] }]} onSubmit={async () => {}} />],
    ['ZustandForm', () => <ZustandForm formId='labels' sections={[{ label: 'A', fields: [fieldOf('text')] }]} />],
  ])('in a %s too', async (_, form) => {
    render(form())
    await act(async () => {})
    await userEvent.click(label())
    expect(screen.getByRole('textbox', { name: 'Place' })).toHaveFocus()
  })
})
