import { describe, it, expect } from 'vitest'
import { bestMatchHref } from './areas'

describe('bestMatchHref', () => {
  const hub = ['/admin/hub?tab=a', '/admin/hub?tab=b']

  it('the longest path wins', () => {
    expect(bestMatchHref(['/admin', '/admin/sales'], '/admin/sales/42')).toBe('/admin/sales')
  })

  it('an href with a query matches only with those params', () => {
    expect(bestMatchHref(hub, '/admin/hub', 'tab=b')).toBe('/admin/hub?tab=b')
    expect(bestMatchHref(hub, '/admin/hub/7', 'tab=a&page=2')).toBe('/admin/hub?tab=a')
  })

  it('the href with the matching query beats the same path without one', () => {
    expect(bestMatchHref(['/admin/hub', ...hub], '/admin/hub', 'tab=b')).toBe('/admin/hub?tab=b')
    expect(bestMatchHref(['/admin/hub', ...hub], '/admin/hub', 'tab=z')).toBe('/admin/hub')
  })

  it('no params in the URL: the first href of the path (the default tab)', () => {
    expect(bestMatchHref(hub, '/admin/hub')).toBe('/admin/hub?tab=a')
  })

  it('no match at all', () => {
    expect(bestMatchHref(hub, '/admin/other', 'tab=a')).toBeUndefined()
  })
})
