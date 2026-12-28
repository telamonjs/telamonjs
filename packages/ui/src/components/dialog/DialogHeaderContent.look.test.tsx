/** The look of a dialog header: `iconStyle`, `stats.position` and the app's defaults for them. */
import type { ReactNode } from 'react'
import { render, screen } from '@testing-library/react'
import { axe } from 'vitest-axe'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DialogDefaultsProvider } from '../../providers/DialogDefaultsProvider'
import type { DialogHeaderConfig } from '../../types/dialog-header'
import { setIconResolver } from '../../utils/icon'
import { DialogHeaderContent } from './DialogHeaderContent'

let phone = false
vi.mock('../../hooks/use-mobile', () => ({ useIsMobile: () => phone }))
vi.unmock('../../ui/badge')
afterEach(() => {
  phone = false
  setIconResolver(null)
})

const config: DialogHeaderConfig<{ total: number }> = {
  icon: 'User',
  iconColor: 'blue',
  title: 'Order 1',
  stats: { columns: 2, items: [{ label: 'Total', value: o => o.total, icon: 'Package', color: 'green' }, { label: 'Items', value: 3, icon: 'List', color: 'blue' }] },
}
const show = (over: Partial<typeof config> = {}, wrap: (node: ReactNode) => ReactNode = node => node) =>
  render(<>{wrap(<DialogHeaderContent item={{ total: 10 }} mode='view' config={{ ...config, ...over }} />)}</>)
const circle = () => document.querySelector('.rounded-full')
const beside = () => document.querySelector('[data-slot=dialog-header-stats-row]')
const firstLine = () => screen.getByRole('heading').closest('.flex-wrap')

describe('the look of a dialog header', () => {
  it('by default: the icon in a circle, the stats beside the title', () => {
    show()
    expect(circle()).not.toBeNull()
    expect(beside()).not.toBeNull()
  })

  it("iconStyle: 'plain' takes the circle off, on a phone too", () => {
    const { unmount } = show({ iconStyle: 'plain' })
    expect(circle()).toBeNull()
    unmount()
    phone = true
    const { container } = show({ iconStyle: 'plain' })
    expect(circle()).toBeNull()
    // white is for the circle: alone it would not show
    expect(container.querySelector('svg')).toHaveClass('text-blue-600')
  })

  it("stats.position: 'below' puts them on a line of their own, in `columns`", async () => {
    const { container } = show({ stats: { ...config.stats!, position: 'below' } })
    expect(beside()).toBeNull()
    expect(firstLine()).not.toContainElement(screen.getByText('Total'))
    expect(screen.getByText('Total').closest('.grid')).toHaveClass('grid-cols-2')
    expect((await axe(container)).violations).toEqual([])
  })

  it.each([false, true])("stats.position: 'chips' puts them as badges under the subtitle (phone: %s)", async isPhone => {
    phone = isPhone
    const { container } = show({ subtitle: 'Acme', stats: { ...config.stats!, position: 'chips' } })
    expect(beside()).toBeNull()
    expect(document.querySelector('[data-slot=dialog-header-stats]')).toBeNull()
    const chips = document.querySelector('[data-slot=dialog-header-chips]')!
    expect(chips).toHaveClass('flex-wrap')
    expect([...chips.querySelectorAll('[data-slot=detail-stat]')].map(c => c.textContent)).toEqual(['Total: 10', 'Items: 3'])
    expect(screen.getByText('Acme').compareDocumentPosition(chips)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(screen.getAllByText('10')).toHaveLength(1)
    expect((await axe(container)).violations).toEqual([])
  })

  it("the app may choose 'chips'; `position: 'beside'` of a dialog wins", () => {
    const app = (node: ReactNode) => <DialogDefaultsProvider headerStatsPosition='chips'>{node}</DialogDefaultsProvider>
    const chips = () => document.querySelector('[data-slot=dialog-header-chips]')
    const { unmount } = show({}, app)
    expect(chips()).not.toBeNull()
    unmount()
    show({ stats: { ...config.stats!, position: 'beside' } }, app)
    expect(chips()).toBeNull()
    expect(beside()).not.toBeNull()
  })

  it('the app may set both; the config of a dialog wins', () => {
    const app = (node: ReactNode) => (
      <DialogDefaultsProvider headerIconStyle='plain' headerStatsPosition='below'>
        <DialogDefaultsProvider buttonIcons={false}>{node}</DialogDefaultsProvider>
      </DialogDefaultsProvider>
    )
    const { unmount } = show({}, app)
    expect(circle()).toBeNull()
    expect(beside()).toBeNull()
    unmount()
    show({ iconStyle: 'circle', stats: { ...config.stats!, position: 'beside' } }, app)
    expect(circle()).not.toBeNull()
    expect(beside()).not.toBeNull()
  })

  it("looks the icons up in the app's registry first", () => {
    setIconResolver(name => (name === 'Invoice' || name === 'Package' ? () => <i data-testid={name} /> : null))
    show({ icon: 'Invoice' })
    expect(screen.getByTestId('Invoice')).toBeInTheDocument()
    expect(screen.getByTestId('Package')).toBeInTheDocument()
  })
})
