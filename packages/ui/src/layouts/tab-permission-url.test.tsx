/**
 * `?tab=` naming a tab the user may not see: the URL follows the tab shown, by
 * history replace, when the owner drives the tabs with `useTabUrlSync`.
 */
import { useSyncExternalStore, type ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { useTabUrlSync } from '../hooks/useTabUrlSync'
import { PermissionsProvider } from '../providers/PermissionsProvider'
import { RecordLink } from '../components/base/RecordLink'
import { AdminPortal } from './shell/AdminPortal'
import { AdminTabs } from './shell/AdminTabs'
import { ContentPortal } from './content-portal'
import { ContentTabs, type TabItem } from './content-tabs'

vi.unmock('../ui/tabs')
vi.unmock('@radix-ui/react-tabs')

let search = new URLSearchParams()
const listeners = new Set<() => void>()
const setUrl = (query: string) => {
  search = new URLSearchParams(query)
  listeners.forEach(fn => fn())
}
const push = vi.fn()
const replace = vi.fn((url: string) => setUrl(url.split('?')[1] ?? ''))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, replace, refresh: vi.fn() }),
  usePathname: () => '/admin/orders/1',
  useSearchParams: () =>
    useSyncExternalStore(
      fn => {
        listeners.add(fn)
        return () => listeners.delete(fn)
      },
      () => search
    ),
}))

const tabs = [
  { value: 'data', label: 'Data', content: <p>Data body</p> },
  { value: 'costs', label: 'Costs', permission: 'costs.read', content: <p>Costs body</p> },
] satisfies TabItem[]
const values = tabs.map(t => t.value)

function Tabs({ as: Component }: { as: typeof ContentTabs | typeof AdminTabs }) {
  const { activeTab, setTab } = useTabUrlSync({ tabs: values })
  return <Component tabs={tabs} value={activeTab} onValueChange={setTab} />
}
function Portal({ as: Component, defaultTab }: { as: typeof ContentPortal | typeof AdminPortal; defaultTab?: string }) {
  const { activeTab, setTab } = useTabUrlSync({ tabs: values, allowNone: true, defaultTab })
  return <Component tabs={tabs} value={activeTab} onValueChange={setTab} />
}

/** The shell around the page asks for other permissions, as the menu does. */
const as = (granted: string[], ui: ReactNode) => (
  <PermissionsProvider can={p => granted.includes(p)}>
    <RecordLink href='/admin/orders' permission='orders.read'>
      Orders
    </RecordLink>
    {ui}
  </PermissionsProvider>
)
const url = () => search.toString()

beforeEach(() => {
  vi.clearAllMocks()
  setUrl('view=42&tab=costs')
})

describe.each([
  ['ContentTabs', ContentTabs],
  ['AdminTabs', AdminTabs],
])('%s', (_, Component) => {
  it('replaces the denied tab with the one shown and keeps the other params', () => {
    render(as(['orders.read'], <Tabs as={Component} />))
    expect(screen.getByText('Data body')).toBeInTheDocument()
    expect(url()).toBe('view=42&tab=data')
    expect(push).not.toHaveBeenCalled()
  })

  it('keeps the link while the permissions load, and opens it when they arrive', () => {
    const { rerender } = render(as([], <Tabs as={Component} />))
    expect(url()).toBe('view=42&tab=costs')
    rerender(as(['orders.read', 'costs.read'], <Tabs as={Component} />))
    expect(screen.getByText('Costs body')).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('replaces it once the permissions arrive without that one', () => {
    const { rerender } = render(as([], <Tabs as={Component} />))
    rerender(as(['orders.read'], <Tabs as={Component} />))
    expect(url()).toBe('view=42&tab=data')
  })
})

describe.each([
  ['ContentPortal', ContentPortal],
  ['AdminPortal', AdminPortal],
])('%s', (_, Component) => {
  it('replaces the denied section with the launcher', () => {
    render(as(['orders.read'], <Portal as={Component} />))
    expect(screen.getByTestId('content-portal-item-data')).toBeInTheDocument()
    expect(url()).toBe('view=42')
    expect(push).not.toHaveBeenCalled()
  })

  it('with a defaultTab the launcher is ?tab=all', () => {
    render(as(['orders.read'], <Portal as={Component} defaultTab='data' />))
    expect(url()).toBe('view=42&tab=all')
  })

  it('keeps the link while the permissions load', () => {
    render(as([], <Portal as={Component} />))
    expect(url()).toBe('view=42&tab=costs')
  })
})

describe('left alone', () => {
  it('a denied default without ?tab', () => {
    setUrl('view=42')
    function Page() {
      const { activeTab, setTab } = useTabUrlSync({ tabs: values, defaultTab: 'costs' })
      return <ContentTabs tabs={tabs} value={activeTab} onValueChange={setTab} />
    }
    render(as(['orders.read'], <Page />))
    expect(screen.getByText('Data body')).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })

  it('controlled tabs that do not use the URL', () => {
    const onValueChange = vi.fn()
    render(as(['orders.read'], <ContentTabs tabs={tabs} value='costs' onValueChange={onValueChange} />))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(replace).not.toHaveBeenCalled()
  })

  it('a granted tab', () => {
    render(as(['orders.read', 'costs.read'], <Tabs as={ContentTabs} />))
    expect(screen.getByText('Costs body')).toBeInTheDocument()
    expect(replace).not.toHaveBeenCalled()
  })
})
