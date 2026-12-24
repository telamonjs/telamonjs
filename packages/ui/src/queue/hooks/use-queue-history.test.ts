import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useQueueHistory } from './use-queue-history'
import { QueueApiProvider } from '../api/provider'
import type { QueueApiAdapter } from '../api/types'

function setup(pollInterval?: number) {
  const getHistory = vi.fn().mockResolvedValue({ jobs: [] })
  const adapter = { getHistory } as unknown as QueueApiAdapter
  const client = new QueryClient()
  const view = renderHook(() => useQueueHistory('billing_send-invoices', 12, pollInterval), {
    wrapper: ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, createElement(QueueApiProvider, { adapter }, children)),
  })
  return { ...view, getHistory }
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

afterEach(() => vi.restoreAllMocks())

describe('useQueueHistory', () => {
  it('polls only with pollInterval', async () => {
    const polled = setup(10)
    await waitFor(() => expect(polled.getHistory.mock.calls.length).toBeGreaterThan(2))
    polled.unmount()

    const once = setup()
    await waitFor(() => expect(once.result.current.isSuccess).toBe(true))
    await pause(50)
    expect(once.getHistory).toHaveBeenCalledTimes(1)
  })

  it('does not poll while the page is hidden', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    const { result, getHistory } = setup(10)
    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    await pause(50)
    expect(getHistory).toHaveBeenCalledTimes(1)
  })
})
