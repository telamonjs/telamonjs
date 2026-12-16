/**
 * ReleaseNotesToast and ReleaseNotesList against the REAL Button, Badge and Dialog primitives.
 */
import { useState } from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { axe } from 'vitest-axe'
import * as axeMatchers from 'vitest-axe/matchers'

import { withAppMessages } from '../../test/intl'
import { Dialog, DialogContent, DialogTitle } from '../../ui/dialog'
import { ReleaseNotesList, ReleaseNotesToast, type ReleaseNoteItem } from './ReleaseNotes'

expect.extend(axeMatchers)

vi.unmock('../../ui/button')
vi.unmock('../../ui/badge')
vi.unmock('../../ui/dialog')

const wrapper = withAppMessages({})
const KEY = 'telamonjs-release-notes-toast'

const items: ReleaseNoteItem[] = [
  { id: 'export', date: '2026-12-01', kind: 'new', title: 'Export reports to CSV', href: '/changelog/export' },
  { id: 'search', date: '2026-12-01', kind: 'improved', title: 'Faster search', body: <p>Results show while you type.</p> },
  { id: 'dates', date: '2026-11-20', kind: 'fixed', title: 'Dates in the calendar' },
]

const toast = () => screen.queryByTestId('release-notes-toast')

function renderToast(props: Partial<Parameters<typeof ReleaseNotesToast>[0]> = {}) {
  const onOpen = vi.fn()
  const onDismiss = vi.fn()
  const utils = render(
    <ReleaseNotesToast items={items} seenAt='2026-11-25' delay={0} onOpen={onOpen} onDismiss={onDismiss} {...props} />,
    { wrapper }
  )
  return { ...utils, onOpen, onDismiss }
}

beforeEach(() => sessionStorage.clear())

describe('ReleaseNotesToast', () => {
  describe('Rendering', () => {
    it('shows the count of unseen items and the newest title', async () => {
      renderToast()
      const el = await screen.findByTestId('release-notes-toast')
      expect(within(el).getByRole('heading', { name: "What's new" })).toBeInTheDocument()
      expect(el).toHaveTextContent('2 updates since your last visit')
      expect(el).toHaveTextContent('Export reports to CSV')
    })

    it('shows nothing when every item was seen', () => {
      renderToast({ seenAt: '2026-12-02' })
      expect(toast()).not.toBeInTheDocument()
    })

    it('counts every item as unseen without seenAt', async () => {
      renderToast({ seenAt: undefined })
      expect(await screen.findByTestId('release-notes-toast')).toHaveTextContent('3 updates')
    })
  })

  describe('Interactions', () => {
    it('the open button calls onOpen and closes', async () => {
      const { onOpen, onDismiss } = renderToast()
      fireEvent.click(await screen.findByRole('button', { name: "See what's new" }))
      expect(onOpen).toHaveBeenCalledTimes(1)
      expect(onDismiss).not.toHaveBeenCalled()
      expect(toast()).not.toBeInTheDocument()
    })

    it('"Later" counts as seen', async () => {
      const { onDismiss } = renderToast()
      fireEvent.click(await screen.findByRole('button', { name: 'Later' }))
      expect(onDismiss).toHaveBeenCalledTimes(1)
      expect(toast()).not.toBeInTheDocument()
    })

    it('the X counts as seen', async () => {
      const { onDismiss } = renderToast()
      fireEvent.click(await screen.findByRole('button', { name: 'Close' }))
      expect(onDismiss).toHaveBeenCalledTimes(1)
    })

    it('Esc closes and counts as seen', async () => {
      const { onDismiss } = renderToast()
      await screen.findByTestId('release-notes-toast')
      // The Esc listener is attached by an effect in the same flush that writes the flag
      await waitFor(() => expect(sessionStorage.getItem(KEY)).toBe('1'))
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onDismiss).toHaveBeenCalledTimes(1)
      expect(toast()).not.toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('shows at most once per session', async () => {
      const first = renderToast()
      await screen.findByTestId('release-notes-toast')
      // The flag is written by an effect after the toast commits: wait for it, do not race it
      await waitFor(() => expect(sessionStorage.getItem(KEY)).toBe('1'))
      first.unmount()
      renderToast()
      await act(() => new Promise(r => setTimeout(r, 20)))
      expect(toast()).not.toBeInTheDocument()
    })

    it('waits `delay` (default 1000 ms) after mount before showing', () => {
      vi.useFakeTimers()
      try {
        renderToast({ delay: undefined })
        act(() => vi.advanceTimersByTime(999))
        expect(toast()).not.toBeInTheDocument()
        act(() => vi.advanceTimersByTime(1))
        expect(toast()).toBeInTheDocument()
      } finally {
        vi.useRealTimers()
      }
    })

    it('uses a configurable key', async () => {
      sessionStorage.setItem(KEY, '1')
      renderToast({ storageKey: 'app-notes' })
      await screen.findByTestId('release-notes-toast')
      await waitFor(() => expect(sessionStorage.getItem('app-notes')).toBe('1'))
    })

    it('waits while a dialog is open and shows once it closes', async () => {
      function Page() {
        const [open, setOpen] = useState(true)
        return (
          <>
            <Dialog open={open} onOpenChange={setOpen}>
              <DialogContent>
                <DialogTitle>Edit order</DialogTitle>
                <button type='button' onClick={() => setOpen(false)}>
                  Done
                </button>
              </DialogContent>
            </Dialog>
            <ReleaseNotesToast items={items} seenAt='2026-11-25' delay={0} onOpen={() => {}} onDismiss={() => {}} />
          </>
        )
      }
      render(<Page />, { wrapper })
      await act(() => new Promise(r => setTimeout(r, 20)))
      expect(screen.getByRole('dialog')).toBeInTheDocument()
      expect(toast()).not.toBeInTheDocument()
      expect(sessionStorage.getItem(KEY)).toBeNull() // not spent while deferred
      fireEvent.click(screen.getByRole('button', { name: 'Done' }))
      expect(await screen.findByTestId('release-notes-toast')).toBeInTheDocument()
    })

    it('hides while a dialog opens over it, then comes back', async () => {
      renderToast()
      await screen.findByTestId('release-notes-toast')
      const modal = document.createElement('div')
      modal.setAttribute('role', 'dialog')
      modal.setAttribute('data-state', 'open')
      await act(async () => {
        document.body.appendChild(modal)
      })
      expect(toast()).not.toBeInTheDocument()
      await act(async () => {
        modal.setAttribute('data-state', 'closed')
      })
      expect(toast()).toBeInTheDocument()
      modal.remove()
    })
  })

  describe('Edge Cases', () => {
    it('still shows when sessionStorage throws', async () => {
      const get = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      const set = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('blocked')
      })
      renderToast()
      expect(await screen.findByTestId('release-notes-toast')).toBeInTheDocument()
      get.mockRestore()
      set.mockRestore()
    })

    it('ignores Esc after closing', async () => {
      const { onDismiss } = renderToast()
      fireEvent.click(await screen.findByRole('button', { name: 'Later' }))
      fireEvent.keyDown(document, { key: 'Escape' })
      expect(onDismiss).toHaveBeenCalledTimes(1)
    })
  })

  describe('Accessibility', () => {
    it('is a named, polite region with no axe violations', async () => {
      renderToast()
      const el = await screen.findByRole('region', { name: "What's new" })
      expect(el).toHaveAttribute('aria-live', 'polite')
      expect(await axe(document.body)).toHaveNoViolations()
    })
  })
})

describe('ReleaseNotesList', () => {
  describe('Rendering', () => {
    it('groups by day, newest first, with a kind badge and links', () => {
      render(<ReleaseNotesList items={items} seenAt='2026-11-25' />, { wrapper })
      const groups = screen.getAllByRole('heading', { level: 3 })
      expect(groups.map(g => g.textContent)).toEqual(['December 1, 2026', 'November 20, 2026'])
      expect(within(screen.getByTestId('release-note-export')).getByText('New feature')).toBeInTheDocument()
      expect(within(screen.getByTestId('release-note-search')).getByText('Improvement')).toBeInTheDocument()
      expect(within(screen.getByTestId('release-note-dates')).getByText('Fix')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'Export reports to CSV' })).toHaveAttribute('href', '/changelog/export')
      expect(screen.getByText('Results show while you type.')).toBeInTheDocument()
    })

    it('localizes in pt-BR without shifting the day (America/Sao_Paulo)', () => {
      render(<ReleaseNotesList items={items} />)
      expect(screen.getAllByRole('heading', { level: 3 })[0]).toHaveTextContent('1 de dezembro de 2026')
    })
  })

  describe('Interactions', () => {
    it('renders titles without href as text', () => {
      render(<ReleaseNotesList items={items} />, { wrapper })
      expect(screen.queryByRole('link', { name: 'Faster search' })).not.toBeInTheDocument()
    })
  })

  describe('State Management', () => {
    it('marks only items after seenAt as New', () => {
      render(<ReleaseNotesList items={items} seenAt='2026-11-25' />, { wrapper })
      expect(within(screen.getByTestId('release-note-export')).getByText('New')).toBeInTheDocument()
      expect(within(screen.getByTestId('release-note-dates')).queryByText('New')).not.toBeInTheDocument()
    })
  })

  describe('Edge Cases', () => {
    it('shows the empty line with no items', () => {
      render(<ReleaseNotesList items={[]} />, { wrapper })
      expect(screen.getByText('No release notes yet')).toBeInTheDocument()
    })

    it('drops items with an invalid date', () => {
      render(<ReleaseNotesList items={[{ id: 'bad', date: 'soon', kind: 'new', title: 'Bad' }]} />, { wrapper })
      expect(screen.queryByText('Bad')).not.toBeInTheDocument()
    })

    it('groups a Date at midnight UTC on its day', () => {
      render(<ReleaseNotesList items={[{ id: 'd', date: new Date('2026-10-05T00:00:00Z'), kind: 'fixed', title: 'T' }]} />, {
        wrapper,
      })
      expect(screen.getByRole('heading', { level: 3 })).toHaveTextContent('October 5, 2026')
    })
  })

  describe('Accessibility', () => {
    it('has no axe violations', async () => {
      const { container } = render(<ReleaseNotesList items={items} seenAt='2026-11-25' label='What changed' />, { wrapper })
      expect(screen.getByRole('region', { name: 'What changed' })).toBeInTheDocument()
      expect(await axe(container)).toHaveNoViolations()
    })
  })
})
