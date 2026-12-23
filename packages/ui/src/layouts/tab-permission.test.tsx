/**
 * `TabItem.permission` in every surface that draws TabItems, against the REAL
 * Tabs primitive: a denied tab has no trigger, and a URL or default that names
 * it never shows its content.
 */
import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { PermissionsProvider } from '../providers/PermissionsProvider'
import { AdminPortal } from './shell/AdminPortal'
import { AdminTabs } from './shell/AdminTabs'
import { ContentPortal, type PortalItem } from './content-portal'
import { ContentTabs, type ContentTabsVariant, type TabItem } from './content-tabs'

vi.unmock('../ui/tabs')
vi.unmock('@radix-ui/react-tabs')

const tabs = [
  { value: 'costs', label: 'Costs', permission: 'costs.read', content: <p>Costs body</p> },
  { value: 'data', label: 'Data', content: <p>Data body</p> },
  { value: 'log', label: 'Log', permission: ['log.read', 'log.manage'], content: <p>Log body</p> },
] satisfies TabItem[]

const names = () => screen.getAllByRole('tab').map(t => t.textContent)
const as = (granted: string[], ui: React.ReactNode) => (
  <PermissionsProvider can={perm => granted.includes(perm)}>{ui}</PermissionsProvider>
)

describe.each(['default', 'pill'] satisfies ContentTabsVariant[])('ContentTabs permission (%s)', variant => {
  it('without a provider every tab shows', () => {
    render(<ContentTabs tabs={tabs} variant={variant} />)
    expect(names()).toEqual(['Costs', 'Data', 'Log'])
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Costs body')
  })

  it('hides a denied tab and starts on the first one granted; any of a list grants', () => {
    render(as(['log.manage'], <ContentTabs tabs={tabs} variant={variant} />))
    expect(names()).toEqual(['Data', 'Log'])
    expect(screen.getByRole('tab', { name: 'Data' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText('Data body')).toBeInTheDocument()
    expect(screen.queryByText('Costs body')).toBeNull()
  })

  it.each(['value', 'defaultValue'])('a %s that names a denied tab shows the first granted one', prop => {
    render(as([], <ContentTabs tabs={tabs} variant={variant} {...{ [prop]: 'log' }} />))
    expect(screen.queryByText('Log body')).toBeNull()
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Data body')
    expect(screen.getByRole('tab', { name: 'Data' })).toHaveAttribute('aria-selected', 'true')
  })

  it('the requested tab opens once the permissions arrive, and its panel goes when they are lost', () => {
    const ui = <ContentTabs tabs={tabs} variant={variant} defaultValue='log' />
    const { rerender } = render(as([], ui))
    rerender(as(['log.read'], ui))
    expect(screen.getByText('Log body')).toBeInTheDocument()
    rerender(as([], ui))
    expect(screen.queryByText('Log body')).toBeNull()
    expect(screen.getByText('Data body')).toBeInTheDocument()
  })

  it('moves between the tabs that show', async () => {
    const onValueChange = vi.fn()
    render(as(['log.read'], <ContentTabs tabs={tabs} variant={variant} onValueChange={onValueChange} />))
    await userEvent.click(screen.getByRole('tab', { name: 'Log' }))
    expect(onValueChange).toHaveBeenCalledWith('log')
    expect(screen.getByText('Log body')).toBeInTheDocument()
  })
})

it('AdminTabs hides a denied tab too', () => {
  render(as([], <AdminTabs tabs={tabs} value='costs' onValueChange={vi.fn()} />))
  expect(names()).toEqual(['Data'])
  expect(screen.queryByText('Costs body')).toBeNull()
})

describe('ContentPortal / AdminPortal permission', () => {
  const items: PortalItem[] = tabs

  it('hides a denied section from the launcher', () => {
    render(as([], <ContentPortal tabs={items} />))
    expect(screen.getByText('Data')).toBeInTheDocument()
    expect(screen.queryByText('Costs')).toBeNull()
  })

  it.each(['value', 'defaultValue'])('a %s that names a denied section shows the launcher', prop => {
    render(as([], <AdminPortal tabs={items} {...{ [prop]: 'costs' }} />))
    expect(screen.queryByText('Costs body')).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.getByTestId('content-portal-item-data')).toBeInTheDocument()
  })

  it('hides it from the rail', () => {
    render(as([], <ContentPortal tabs={items} value='data' />))
    expect(screen.getByRole('navigation')).toHaveTextContent('Data')
    expect(screen.getByRole('navigation')).not.toHaveTextContent('Costs')
  })
})
