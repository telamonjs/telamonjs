/** A list that failed to load says when it last tried, and again after "Try again" */
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NextIntlClientProvider } from 'next-intl'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { ListPage } from './ListPage'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin/orders',
  useSearchParams: () => new URLSearchParams(),
}))
let now: ReturnType<typeof vi.spyOn>
afterEach(() => now.mockRestore())

const queryFn = vi.fn(async (): Promise<never> => {
  throw new Error('Server is down')
})

describe('the time of the last try', () => {
  it.each([true, false])('infiniteScroll: %s', async infiniteScroll => {
    now = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 2, 1, 14, 32, 5))
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <NextIntlClientProvider locale='en-GB' timeZone='UTC' messages={telamonjsMessages.en}>
          <ListPage
            config={{
              module: { name: 'orders', title: 'Orders', route: '/admin/orders' },
              list: { title: 'Orders', description: 'd', columns: [], infiniteScroll },
              form: { sections: [] },
              query: { queryKey: ['orders-last-try', infiniteScroll], queryFn },
              mutations: {},
            }}
          />
        </NextIntlClientProvider>
      </QueryClientProvider>
    )
    expect(await screen.findByText('Last try at 14:32:05')).toBeInTheDocument()
    now.mockReturnValue(Date.UTC(2026, 2, 1, 14, 32, 9))
    await userEvent.click(screen.getByTestId('list-retry'))
    await waitFor(() => expect(screen.getByText('Last try at 14:32:09')).toBeInTheDocument())
  })
})
