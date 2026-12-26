/** ZustandForm like the other forms: the dialog around it asks before it is lost, and the app's icons rule */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import type { FormSection } from '../../types/forms/admin-form'
import { ViewDialog } from '../dialog/view-dialog'
import { ZustandForm, type ZustandFormProps } from './ZustandForm'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('@radix-ui/react-slot')

const sections: FormSection[] = [{ label: 'Order', fields: [{ name: 'code', label: 'Code', type: 'text' }] }]
let count = 0
const form = (props: Partial<ZustandFormProps> = {}) => (
  <ZustandForm formId={`order-${++count}`} sections={sections} data={{ code: 'A1' }} {...props} />
)
const code = () => screen.findByLabelText('Code')
const save = () => userEvent.click(screen.getByTestId('zustand-form-submit-button'))

describe('ZustandForm inside a dialog', () => {
  const onOpenChange = vi.fn()
  const show = (props?: Partial<ZustandFormProps>) => {
    const content = form(props)
    render(
      <ViewDialog id='1' open onOpenChange={onOpenChange} title='Order 1' fetchAction={async id => ({ id })} renderContent={() => content} />
    )
  }
  const close = () => userEvent.keyboard('{Escape}')
  beforeEach(() => onOpenChange.mockClear())

  it('asks before what was typed is lost', async () => {
    show()
    await userEvent.type(await code(), 'x')
    await close()
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  it.each<[string, Partial<ZustandFormProps>]>([
    ['untouched', {}],
    ['saved by onSubmit', { onSubmit: vi.fn(async () => {}) }],
    ['saved by an action', { action: vi.fn(async () => ({ success: true })), onSuccess: () => {} }],
  ])('%s: it closes at once', async (name, props) => {
    show(props)
    const input = await code()
    if (name !== 'untouched') {
      await userEvent.type(input, 'x')
      await save()
      await waitFor(() => expect(props.onSubmit ?? props.action).toHaveBeenCalled())
      await waitFor(() => expect(screen.getByTestId('zustand-form-submit-button')).toBeEnabled())
    }
    await close()
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false)
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })

  it.each<[string, Partial<ZustandFormProps>]>([
    ['the save fails', { onSubmit: async () => Promise.reject(new Error('offline')) }],
    ['the action refuses', { action: async () => ({ success: false, error: 'no' }) }],
  ])('still asks when %s', async (_, props) => {
    show(props)
    await userEvent.type(await code(), 'x')
    await save()
    await waitFor(() => expect(screen.getByTestId('zustand-form-submit-button')).toBeEnabled())
    await close()
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument()
  })
})

describe('ZustandForm that is the page', () => {
  it('tells the guard of the page, and clears it once saved and when it leaves', async () => {
    const onDirtyChange = vi.fn()
    const view = render(form({ onDirtyChange, onSubmit: async () => {} }))
    fireEvent.change(await code(), { target: { value: 'B2' } })
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
    await save()
    await waitFor(() => expect(onDirtyChange).toHaveBeenLastCalledWith(false))
    fireEvent.change(await code(), { target: { value: 'C3' } })
    expect(onDirtyChange).toHaveBeenLastCalledWith(true)
    view.unmount()
    expect(onDirtyChange).toHaveBeenLastCalledWith(false)
  })
})

describe('the icons of its buttons', () => {
  const icons = () =>
    ['cancel', 'submit'].map(name => screen.getByTestId(`zustand-form-${name}-button`).querySelectorAll('svg, [data-testid^="icon-"]').length)

  it.each([true, false])('follow the app, and the prop over it (useTabs: %s)', useTabs => {
    const { unmount } = render(form({ useTabs }))
    expect(icons()).toEqual([1, 1])
    unmount()
    const off = render(<DialogDefaultsProvider buttonIcons={false}>{form({ useTabs })}</DialogDefaultsProvider>)
    expect(icons()).toEqual([0, 0])
    off.unmount()
    render(<DialogDefaultsProvider buttonIcons={false}>{form({ useTabs, buttonIcons: true })}</DialogDefaultsProvider>)
    expect(icons()).toEqual([1, 1])
  })
})
