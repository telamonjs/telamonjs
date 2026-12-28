/** `toolbarMenu`: the app's items in the one "⋯" of the list, at every width, with an export or not. */
import type { ReactNode } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { axe } from 'vitest-axe'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator } from '../ui/dropdown-menu'
import { withAppMessages } from '../test/intl'
import type { CrudConfig } from '../types/crud'
import { ListPage } from './ListPage'

vi.unmock('../ui/button')
vi.unmock('@radix-ui/react-slot')
// swapped by a resolve.alias in vitest.config.ts: an absolute path is the real one
vi.mock('../ui/dropdown-menu', async () => vi.importActual(new URL('../ui/dropdown-menu.tsx', import.meta.url).pathname))
let phone = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
beforeEach(() => {
  phone = false
})

let seq = 0
const onDaily = vi.fn()
const items = (
  <>
    <DropdownMenuLabel>Reports</DropdownMenuLabel>
    <DropdownMenuItem onSelect={onDaily}>Daily</DropdownMenuItem>
    <DropdownMenuSeparator />
    <DropdownMenuItem>Import</DropdownMenuItem>
  </>
)
function show(list: Partial<CrudConfig<{ id: string }>['list']>, toolbarMenu: ReactNode) {
  seq += 1
  const config: CrudConfig<{ id: string }> = {
    module: { name: 'orders', title: 'Orders', route: `/admin/orders-menu-${seq}` },
    list: { title: '', description: '', columns: [{ accessorKey: 'id', header: 'Id' }], ...list },
    query: {
      queryKey: ['orders-menu', seq],
      queryFn: async () => ({ data: [{ id: '1' }], total: 1, page: 1, pageSize: 10, totalPages: 1 }),
    },
    mutations: {},
  }
  const Wrapper = withAppMessages({})
  return render(
    <Wrapper>
      <QueryClientProvider client={new QueryClient()}>
        <ListPage config={config} toolbarMenu={toolbarMenu} />
      </QueryClientProvider>
    </Wrapper>
  )
}
const refreshButton = () => screen.queryByRole('button', { name: 'Refresh' })

describe.each([['desktop', false], ['phone', true]])('toolbarMenu on a %s', (_, isPhone) => {
  beforeEach(() => {
    phone = isPhone
  })

  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('one menu with everything (enableExport: %s, actionsMenu: %s)', async (enableExport, actionsMenu) => {
    show({ enableExport, toolbar: { actionsMenu } }, items)
    const trigger = screen.getByRole('button', { name: 'More actions' })
    expect(refreshButton()).toBeNull()
    expect(screen.queryByTestId('export-menu-trigger')).toBeNull()

    trigger.focus()
    await userEvent.keyboard('{Enter}')
    const menu = screen.getByRole('menu')
    const names = within(menu).getAllByRole('menuitem').map(item => item.textContent)
    expect(names).toEqual(['Refresh', ...(enableExport ? ['Excel (.xlsx)', 'CSV (.csv)', 'PDF (.pdf)'] : []), 'Daily', 'Import'])
    expect(within(menu).getByText('Reports')).toBeInTheDocument()
    expect((await axe(menu)).violations).toEqual([])

    await userEvent.keyboard('{End}{ArrowUp}')
    expect(screen.getByRole('menuitem', { name: 'Daily' })).toHaveFocus()
    onDaily.mockClear()
    await userEvent.keyboard('{Enter}')
    expect(onDaily).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('nothing to put in it: the toolbar is as it was', () => {
    show({ enableExport: false, toolbar: { actionsMenu: true } }, false)
    expect(screen.queryByRole('button', { name: 'More actions' })).toBeNull()
    expect(refreshButton()).toBeInTheDocument()
  })

  it('`showRefresh: false` leaves only the items of the app, without a line on top', async () => {
    show({ toolbar: { showRefresh: false } }, <DropdownMenuItem>Import</DropdownMenuItem>)
    await userEvent.click(screen.getByRole('button', { name: 'More actions' }))
    expect(screen.getAllByRole('menuitem').map(item => item.textContent)).toEqual(['Import'])
    expect(screen.queryByRole('separator')).toBeNull()
  })
})
