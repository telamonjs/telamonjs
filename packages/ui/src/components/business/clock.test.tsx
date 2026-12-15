/**
 * The shared clock: one interval for every ElapsedTime and Countdown on the page.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/react'

import { withAppMessages } from '../../test/intl'
import { Countdown } from './Countdown'
import { ElapsedTime } from './ElapsedTime'

const wrapper = withAppMessages({})

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('shared clock', () => {
  it('runs one interval for many components and clears it when the last unmounts', () => {
    expect(vi.getTimerCount()).toBe(0)
    const a = render(<ElapsedTime since={new Date()} />, { wrapper })
    const b = render(
      <>
        <ElapsedTime since={new Date()} />
        <Countdown until={new Date(Date.now() + 60_000)} />
      </>,
      { wrapper }
    )
    expect(vi.getTimerCount()).toBe(1)
    a.unmount()
    expect(vi.getTimerCount()).toBe(1)
    b.unmount()
    expect(vi.getTimerCount()).toBe(0)
  })
})
