/** The footer of the view dialogs: `footerClose` and the row actions with `footer`. */
import type { ReactNode } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import { PermissionsProvider } from '../../providers/PermissionsProvider'
import type { CustomAction, DataTableActionsConfig } from '../../types/actions'
import type { DialogConfig } from '../../types/crud'
import { CrudViewDialog, type CrudViewDialogProps } from './crud-view-dialog'

vi.unmock('../../ui/dialog')
vi.unmock('../../ui/button')
vi.unmock('../../ui/alert-dialog')
vi.unmock('../../ui/sheet')
vi.unmock('@radix-ui/react-slot')
let phone = false
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/orders',
  useSearchParams: () => new URLSearchParams(),
}))

type Order = { id: string; number: string; status: string; customer?: string }
const getForView = vi.fn<(id: string) => Promise<Order>>()
beforeEach(() => {
  phone = false
  getForView.mockReset().mockResolvedValue({ id: '1', number: 'A-1', status: 'open' })
})

const portal: DialogConfig<Order>['portal'] = {
  sections: () => [{ value: 'data', label: 'Data', content: 'Body' }],
  defaultSection: 'data',
}
interface Options extends Partial<Omit<CrudViewDialogProps<Order>, 'config'>> {
  view?: Partial<DialogConfig<Order>>
  custom?: CustomAction<Order>[]
  actions?: DataTableActionsConfig<Order>
  wrap?: (ui: ReactNode) => ReactNode
}
async function show({ view, custom, actions, wrap = ui => ui, ...props }: Options = {}) {
  const onOpenChange = vi.fn()
  const result = render(
    <>
      {wrap(
        <CrudViewDialog<Order>
          config={{
            dialogs: { view: { title: 'Order', ...(view?.portal ? {} : { renderContent: () => 'Body' }), ...view } },
            mutations: { getForView },
            actionsConfig: { custom, ...actions },
          }}
          id='1'
          open
          onOpenChange={onOpenChange}
          {...props}
        />
      )}
    </>
  )
  await screen.findByText('Body', {}, { timeout: 10_000 })
  return { ...result, onOpenChange }
}
const close = () => screen.queryByTestId('view-dialog-close-button')
const app = (footerClose: boolean | 'desktop') => (ui: ReactNode) => (
  <DialogDefaultsProvider footerClose={footerClose}>
    <DialogDefaultsProvider buttonIcons>{ui}</DialogDefaultsProvider>
  </DialogDefaultsProvider>
)
const bothKinds = [
  ['view', {}],
  ['portal', { portal }],
] as const

describe.each(bothKinds)('footerClose: %s dialog', (_, view) => {
  it('by default there is no footer without an action', async () => {
    await show({ view })
    expect(close()).toBeNull()
  })

  it.each([
    [true, false, true],
    [true, true, true],
    ['desktop', false, true],
    ['desktop', true, false],
    [false, false, false],
  ] as const)('%s, on a phone %s: Close shows %s', async (footerClose, isPhone, shows) => {
    phone = isPhone
    const { onOpenChange } = await show({ view: { ...view, footerClose } })
    expect(Boolean(close())).toBe(shows)
    if (!shows) return
    await userEvent.click(close()!)
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('the app chooses for every dialog, and a dialog wins, `false` included', async () => {
    const { unmount } = await show({ view, wrap: app(true) })
    expect(close()).not.toBeNull()
    unmount()
    await show({ view: { ...view, footerClose: false }, wrap: app(true) })
    expect(close()).toBeNull()
  })
})

describe.each(bothKinds)('row actions with `footer`: %s dialog', (_, view) => {
  const isView = view === bothKinds[0][1]
  /** The buttons of the footer; the X of the header is another "Fechar" */
  const names = () =>
    screen
      .getAllByRole('button')
      .filter(b => b === close() || /Print|Approve|Refuse|Editar/.test(b.textContent ?? ''))
      .map(b => b.textContent)
  // Beside another button, the footer of a desktop always had it
  const closeToo = isView ? ['Fechar'] : []

  it('at the start or at the end; an action without `footer` stays in the row', async () => {
    const { baseElement } = await show({
      view: { ...view, footerClose: true },
      custom: [
        { id: 'approve', label: 'Approve', footer: 'end' },
        { id: 'print', label: 'Print', footer: 'start' },
        { id: 'row', label: 'Refuse' },
      ],
      footer: { onEdit: vi.fn() },
    })
    expect(names()).toEqual(['Print', 'Fechar', 'Approve', ...(isView ? ['Editar'] : [])])
    expect((await axe(baseElement)).violations).toEqual([])
  })

  it('follows `permission` (the checker of the config, else the provider) and `visible`', async () => {
    const custom: CustomAction<Order>[] = [
      { id: 'approve', label: 'Approve', footer: 'end', permission: 'orders.approve' },
      { id: 'refuse', label: 'Refuse', footer: 'end', visible: o => o.status === 'closed' },
      { id: 'print', label: 'Print', footer: 'end' },
    ]
    const { unmount } = await show({ view, custom, actions: { can: () => false } })
    expect(names()).toEqual([...closeToo, 'Print'])
    unmount()
    const second = await show({
      view,
      custom,
      wrap: ui => <PermissionsProvider can={() => false}>{ui}</PermissionsProvider>,
    })
    expect(names()).toEqual([...closeToo, 'Print'])
    second.unmount()
    await show({ view, custom, actions: { userPermissions: ['orders.approve'] } })
    expect(names()).toEqual([...closeToo, 'Approve', 'Print'])
  })

  it('off: disabled, with the reason; without a label the tooltip is the text', async () => {
    const handler = vi.fn()
    await show({
      view,
      custom: [
        {
          id: 'approve',
          label: 'Approve',
          footer: 'end',
          enabled: false,
          tooltip: { content: 'Waiting for the stock', showWhenDisabled: true },
          handler,
        },
        { id: 'print', tooltip: 'Print', footer: 'end' },
      ],
    })
    const approve = screen.getByRole('button', { name: /^Approve/ })
    expect(approve).toBeDisabled()
    expect(approve).toHaveAttribute('title', 'Waiting for the stock')
    expect(screen.getByRole('button', { name: /^Print/ })).toHaveTextContent('Print')
  })

  it('asks first, shows the progress, tells the list and reads the record again', async () => {
    let finish!: () => void
    const handler = vi.fn(() => new Promise<void>(resolve => (finish = resolve)))
    const onAfterAction = vi.fn()
    await show({
      view,
      row: { id: '1', number: 'A-1', status: 'waiting', customer: 'Acme' },
      custom: [
        {
          id: 'approve',
          label: 'Approve',
          footer: 'end',
          visible: o => o.status !== 'approved',
          confirmDialog: { title: o => `Approve the order of ${o.customer}?`, confirmText: 'Yes' },
          handler,
        },
      ],
      actions: { onAfterAction },
    })
    await userEvent.click(screen.getByRole('button', { name: /^Approve/ }))
    const question = await screen.findByRole('alertdialog', { name: 'Approve the order of Acme?' })
    expect(handler).not.toHaveBeenCalled()
    await userEvent.click(within(question).getByRole('button', { name: 'Yes' }))
    // the record of the dialog wins over the row
    const record = { id: '1', number: 'A-1', status: 'open', customer: 'Acme' }
    expect(handler).toHaveBeenCalledWith(record)
    expect(document.querySelector('[data-loading]')).not.toBeNull()

    getForView.mockResolvedValue({ id: '1', number: 'A-1', status: 'approved' })
    finish()
    await waitFor(() => expect(screen.queryByRole('button', { name: /^Approve/ })).toBeNull())
    expect(onAfterAction).toHaveBeenCalledExactlyOnceWith('approve', record, undefined)
    expect(getForView).toHaveBeenCalledTimes(2)
  })

  it('phone: the buttons share the row and go to another line, 44 px high', async () => {
    phone = true
    await show({ view, custom: ['Approve', 'Refuse', 'Print'].map(label => ({ id: label, label, footer: 'end' as const })) })
    const row = screen.getByRole('button', { name: /^Print/ }).parentElement!
    expect(row).toHaveClass('flex-wrap', 'max-md:[&>*]:flex-1', 'max-md:[&_button]:h-11')
    expect(within(row).getAllByRole('button')).toHaveLength(3)
  })
})

it('`portal.footerActions` come before those of the row, and do not run the callback of the list', async () => {
  const onAfterAction = vi.fn()
  await show({
    view: { portal: { ...portal, footerActions: [{ id: 'send', label: 'Send', handler: async () => undefined }] } },
    custom: [{ id: 'approve', label: 'Approve', footer: 'end' }],
    actions: { onAfterAction },
  })
  const send = screen.getByRole('button', { name: /^Send/ })
  expect(send.compareDocumentPosition(screen.getByRole('button', { name: /^Approve/ }))).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  await userEvent.click(send)
  await waitFor(() => expect(getForView).toHaveBeenCalledTimes(2))
  expect(onAfterAction).not.toHaveBeenCalled()
})
