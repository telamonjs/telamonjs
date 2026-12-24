import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { axe } from 'vitest-axe'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { z } from 'zod'
import { ListPage } from './ListPage'
import type { CreateDialogConfig, CrudConfig } from '../types/crud'

vi.unmock('../ui/dialog')
vi.unmock('../ui/button')
vi.unmock('../ui/input')
let mockIsMobile = false
vi.mock('../hooks/use-mobile', () => ({ useIsMobile: () => mockIsMobile }))
const toastSuccess = vi.hoisted(() => vi.fn())
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/articles',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('../data/InfiniteList', () => ({ InfiniteList: () => null }))

interface Article {
  id: string
  title: string
  status: 'draft' | 'published'
  notes?: string
}

const create = vi.fn()
const queryFn = vi.fn(async () => ({ data: [] as Article[], total: 0, page: 1, totalPages: 0 }))

type Actions = CreateDialogConfig<Article, { id: string }>['submitActions']

async function open(submitActions: Actions, extra: Partial<CrudConfig<Article, Article, { id: string }>> = {}) {
  const config: CrudConfig<Article, Article, { id: string }> = {
    module: { name: 'articles', title: 'Articles', route: '/articles' },
    list: { columns: [{ accessorKey: 'title', header: 'Title' }] },
    query: { queryKey: ['articles'], queryFn },
    form: {
      sections: [
        {
          label: 'Article',
          fields: [
            { name: 'title', label: 'Title', type: 'text' },
            { name: 'notes', label: 'Notes', type: 'text' },
          ],
        },
      ],
    },
    mutations: { create: { mutationFn: create } },
    dialogs: {
      create: { title: 'New article', submitText: 'Create', defaultValues: { status: 'draft', notes: 'Hi' }, submitActions },
    },
    ...extra,
  }
  const user = userEvent.setup()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <ListPage<Article> config={config} />
    </QueryClientProvider>
  )
  await user.click((await screen.findAllByRole('button', { name: /novo|adicionar/i }))[0])
  // the dialog is loaded on the first opening
  await screen.findByRole('dialog', { name: 'New article' }, { timeout: 10_000 })
  return user
}
const button = (name: string) => screen.getByRole('button', { name })
const title = () => screen.getByRole('textbox', { name: 'Title' })

beforeEach(() => {
  vi.clearAllMocks()
  mockIsMobile = false
  create.mockResolvedValue({ success: true, data: { id: '7' } })
})

describe('ListPage dialogs.create.submitActions', () => {
  describe('Rendering', () => {
    it('come between Cancel and the main button; one without permission is not there', async () => {
      await open([{ label: 'Publish' }, { label: 'Approve', permission: 'articles.approve' }, { label: 'Save and new', permission: 'articles.create' }], {
        permissions: { can: p => p === 'articles.create' },
      })
      const names = within(screen.getByTestId('form-submit-button').parentElement!)
        .getAllByRole('button')
        .map(b => b.textContent)
      expect(names).toEqual(['Cancelar', 'Publish', 'Save and new', 'Create'])
    })
  })

  describe('Interactions', () => {
    it('sends the values of the pressed button over those of the form, validated together', async () => {
      const validation = z.object({
        title: z.string(),
        notes: z.string().optional(),
        status: z.enum(['draft', 'published']),
      }).refine(v => v.status !== 'published' || v.title.length > 0, { path: ['title'], message: 'Name it to publish' })
      const user = await open([{ label: 'Publish', values: { status: 'published' } }], {
        form: { validation, sections: [{ label: 'Article', fields: [{ name: 'title', label: 'Title', type: 'text' }] }] },
      })
      await user.type(title(), 'x')
      await user.clear(title())
      await user.click(button('Publish'))
      expect((await screen.findAllByText('Name it to publish')).length).toBeGreaterThan(0)
      expect(create).not.toHaveBeenCalled()

      await user.type(title(), 'One')
      await user.click(button('Publish'))
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
      expect(create.mock.calls[0][0]).toMatchObject({ title: 'One', status: 'published' })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('Enter uses the main button, also after a failed press of another one', async () => {
      create.mockRejectedValueOnce(new Error('Offline'))
      const user = await open([{ label: 'Publish', values: { status: 'published' } }])
      await user.type(title(), 'One')
      await user.click(button('Publish'))
      await screen.findByText('Offline')
      await user.type(title(), '{Enter}')
      await waitFor(() => expect(create).toHaveBeenCalledTimes(2))
      expect(create.mock.calls[1][0]).toMatchObject({ title: 'One', status: 'draft' })
    })

    it('hands the created record to `onSuccess`, and calls it without one too', async () => {
      const onSuccess = vi.fn()
      const user = await open([{ label: 'Save and open', onSuccess, keepOpen: true }])
      await user.click(button('Save and open'))
      await waitFor(() => expect(onSuccess).toHaveBeenCalledWith({ id: '7' }))
      create.mockResolvedValueOnce({ success: true })
      await user.click(button('Save and open'))
      await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(2))
      expect(onSuccess).toHaveBeenLastCalledWith(undefined)
    })

    it('the dialog is closed and off the address when `onSuccess` navigates', async () => {
      window.history.replaceState(null, '', '/articles?tab=2&create=1')
      const seen = vi.fn()
      const user = await open([], {
        dialogs: {
          create: {
            title: 'New article',
            urlParam: 'create',
            submitActions: [{ label: 'Save and open', onSuccess: () => seen(window.location.search) }],
          },
        },
      })
      await user.click(button('Save and open'))
      await waitFor(() => expect(seen).toHaveBeenCalledWith('?tab=2'))
      window.history.replaceState(null, '', '/')
    })

    it('does not call `onSuccess` when the create fails', async () => {
      create.mockResolvedValueOnce({ success: false, message: 'Taken' })
      const onSuccess = vi.fn()
      const user = await open([{ label: 'Save and open', onSuccess }])
      await user.click(button('Save and open'))
      await screen.findByText('Taken')
      expect(onSuccess).not.toHaveBeenCalled()
    })
  })

  describe('State Management', () => {
    it('keepOpen: refreshed list, default values, focus on the first field and a message', async () => {
      const user = await open([{ label: 'Save and new', keepOpen: true }])
      const lists = queryFn.mock.calls.length
      await user.type(title(), 'One')
      await user.type(screen.getByRole('textbox', { name: 'Notes' }), ' there')
      await user.click(button('Save and new'))
      await waitFor(() => expect(title()).toHaveValue(''))
      expect(screen.getByRole('textbox', { name: 'Notes' })).toHaveValue('Hi')
      expect(title()).toHaveFocus()
      expect(toastSuccess).toHaveBeenCalledTimes(1)
      await waitFor(() => expect(queryFn.mock.calls.length).toBeGreaterThan(lists))

      // nothing left to discard
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('keepOpen: the message of the mutation is not repeated', async () => {
      create.mockResolvedValue({ success: true, message: 'Article created' })
      const user = await open([{ label: 'Save and new', keepOpen: true }])
      await user.click(button('Save and new'))
      await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Article created'))
      await waitFor(() => expect(title()).toHaveFocus())
      expect(toastSuccess).toHaveBeenCalledTimes(1)
    })

    it('one submit at a time, and only the pressed button is busy', async () => {
      let done = (_: unknown) => {}
      create.mockImplementation(() => new Promise(resolve => (done = resolve)))
      const user = await open([{ label: 'Publish' }, { label: 'Save and new', keepOpen: true }])
      await user.dblClick(button('Publish'))
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
      const busy = screen.getAllByRole('button').filter(b => b.getAttribute('aria-busy') === 'true')
      expect(busy.map(b => b.dataset.testid)).toEqual(['form-submit-action-0'])
      expect(button('Save and new')).toBeDisabled()
      expect(screen.getByTestId('form-submit-button')).toBeDisabled()
      expect(screen.getByTestId('form-submit-button')).toHaveTextContent('Create')
      done({ success: true })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(create).toHaveBeenCalledTimes(1)
    })
  })

  describe('Edge Cases', () => {
    it('a validation that breaks does not lock the buttons', async () => {
      const check = vi.fn().mockRejectedValueOnce(new Error('Offline')).mockResolvedValue(true)
      const validation = z.object({ title: z.string().optional() }).refine(check)
      const lost = vi.fn()
      process.on('unhandledRejection', lost)
      const user = await open([{ label: 'Publish' }], {
        form: { validation, sections: [{ label: 'Article', fields: [{ name: 'title', label: 'Title', type: 'text' }] }] },
      })
      await user.click(button('Publish'))
      await waitFor(() => expect(check).toHaveBeenCalledTimes(1))
      await user.click(button('Publish'))
      await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
      process.off('unhandledRejection', lost)
    })

    it('`values` are sent even for a field the form hides', async () => {
      const user = await open([{ label: 'Publish', values: { status: 'published' } }], {
        form: {
          sections: [
            {
              label: 'Article',
              fields: [
                { name: 'title', label: 'Title', type: 'text' },
                { name: 'status', label: 'Status', type: 'text', visibleWhen: () => false },
              ],
            },
          ],
        },
      })
      await user.click(button('Publish'))
      await waitFor(() => expect(create).toHaveBeenCalled())
      expect(create.mock.calls[0][0]).toMatchObject({ status: 'published' })
    })

    it('a dotted key sets the nested value and keeps its siblings', async () => {
      const user = await open([{ label: 'Publish', values: { 'meta.status': 'published' } }], {
        dialogs: {
          create: {
            title: 'New article',
            defaultValues: { meta: { status: 'draft', lang: 'en' } },
            submitActions: [{ label: 'Publish', values: { 'meta.status': 'published' } }],
          },
        },
      })
      await user.click(button('Publish'))
      await waitFor(() => expect(create).toHaveBeenCalled())
      expect(create.mock.calls[0][0].meta).toEqual({ status: 'published', lang: 'en' })
    })
  })

  describe('Accessibility', () => {
    it.each([false, true])('has no violation (phone: %s)', async mobile => {
      mockIsMobile = mobile
      await open([{ label: 'Publish' }, { label: 'Save and new', keepOpen: true }])
      expect((await axe(screen.getByRole('dialog'))).violations).toEqual([])
    })
  })
})
