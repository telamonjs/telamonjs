/** `tabsVariant` and `tabsNavigation` of a form with `useTabs`, and the app's defaults for them. */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { withAppMessages } from '../../test/intl'
import { CrudEditDialog } from '../dialog/crud-edit-dialog'
import { AdminForm, type AdminFormProps, type FormSection } from './AdminForm'

vi.unmock('../../ui/label')
vi.unmock('../../ui/button')
vi.unmock('../../ui/input')
vi.unmock('../../ui/dialog')
let phone = false
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))
afterEach(() => {
  phone = false
})

const sections: FormSection[] = [
  { label: 'Order', icon: 'Package', fields: [{ name: 'code', label: 'Code', type: 'text' }] },
  { label: 'Shipping', fields: [{ name: 'address', label: 'Address', type: 'text' }] },
]
const onSubmitValues = vi.fn(async () => ({ success: true }))
const form = (props: Partial<AdminFormProps<Record<string, unknown>>> = {}) => (
  <AdminForm sections={sections} useTabs onSubmitValues={onSubmitValues} onSuccess={() => {}} {...props} />
)
const show = (ui: ReactNode) => render(<>{ui}</>, { wrapper: withAppMessages({}) })
const app = (ui: ReactNode) => (
  <DialogDefaultsProvider formTabsVariant='underline' formTabsNavigation={false}>
    <DialogDefaultsProvider buttonIcons={false}>{ui}</DialogDefaultsProvider>
  </DialogDefaultsProvider>
)
const underlined = () => screen.getAllByRole('tab').every(tab => tab.className.includes('after:bg-primary'))
const next = () => screen.queryByRole('button', { name: 'Next' })
const footer = () => document.querySelector('[data-slot=form-tabs-footer]')

describe('the tabs of a form', () => {
  it('by default: the cards, with Previous, Next and the dots', () => {
    show(form())
    expect(underlined()).toBe(false)
    expect(next()).toBeInTheDocument()
    expect(screen.getByRole('status', { name: 'Tab 1 of 2' })).toBeInTheDocument()
  })

  it("tabsVariant: 'underline' changes the look alone", async () => {
    const { container } = show(form({ tabsVariant: 'underline' }))
    expect(underlined()).toBe(true)
    expect(screen.getByRole('tab', { name: 'Order' })).toHaveAttribute('data-state', 'active')
    // no icon of its own, no icon
    expect(screen.getAllByRole('tab').map(tab => tab.querySelectorAll('svg').length)).toEqual([1, 0])
    expect(next()).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Shipping' }))
    expect(screen.getByRole('tab', { name: 'Shipping' })).toHaveAttribute('data-state', 'active')
    expect((await axe(container)).violations).toEqual([])
  })

  it('tabsNavigation: false leaves only Cancel and Save, and an error still opens its tab', async () => {
    show(form({ tabsNavigation: false, validation: z.object({ address: z.string().min(3) }) }))
    expect(next()).toBeNull()
    expect(screen.queryByRole('status', { name: /Tab/ })).toBeNull()
    expect(underlined()).toBe(false)
    expect([...footer()!.querySelectorAll('button')].map(b => b.textContent)).toEqual(['Cancel', 'Save'])
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    expect(await screen.findByLabelText(/Address/)).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Shipping' })).toHaveAttribute('aria-selected', 'true')
    expect(onSubmitValues).not.toHaveBeenCalled()
  })

  it('the strip moves to a tab that opens out of sight, and only it', async () => {
    const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      return (this.id === 'tab-1' ? { left: 350, right: 480 } : { left: 0, right: 375 }) as DOMRect
    })
    const scrollBy = vi.fn()
    show(form({ validation: z.object({ address: z.string().min(3) }) }))
    screen.getByRole('tablist').scrollBy = scrollBy
    expect(scrollBy).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: 'Save' }))
    await screen.findByLabelText(/Address/)
    expect(scrollBy).toHaveBeenCalledExactlyOnceWith({ left: 161, behavior: 'smooth' })
    rect.mockRestore()
  })

  it('no footer when both the buttons and the navigation are off', () => {
    const { unmount } = show(form({ tabsNavigation: false, hideButtons: true }))
    expect(footer()).toBeNull()
    unmount()
    show(form({ hideButtons: true }))
    expect(footer()).not.toBeNull()
  })

  it('the app may set both; a form wins', () => {
    const { unmount } = show(app(form()))
    expect(underlined()).toBe(true)
    expect(next()).toBeNull()
    unmount()
    show(app(form({ tabsVariant: 'default', tabsNavigation: true })))
    expect(underlined()).toBe(false)
    expect(next()).toBeInTheDocument()
  })

  it('a phone keeps its footer: no navigation, whatever the option', () => {
    phone = true
    show(form({ tabsNavigation: true }))
    expect(next()).toBeNull()
    expect(footer()).not.toBeNull()
  })

  it('a dialog of the CrudConfig says it for its form, over the app', async () => {
    const dialog = (edit: object) => (
      <CrudEditDialog
        config={{
          dialogs: { edit: { title: 'Edit', useTabs: true, ...edit } },
          mutations: { getForEdit: async () => ({ id: '1', code: 'A' }), update: { mutationFn: vi.fn(), invalidates: [] } },
          form: { sections },
        }}
        id='1'
        open
        onOpenChange={() => {}}
      />
    )
    const { unmount } = show(dialog({ tabsVariant: 'underline', tabsNavigation: false }))
    await screen.findAllByRole('tab', {}, { timeout: 10_000 })
    expect(underlined()).toBe(true)
    expect(next()).toBeNull()
    unmount()
    show(app(dialog({ tabsNavigation: true })))
    await screen.findAllByRole('tab', {}, { timeout: 10_000 })
    expect(underlined()).toBe(true)
    expect(next()).toBeInTheDocument()
  })
})
