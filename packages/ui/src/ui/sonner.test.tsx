import { act, render, screen } from '@testing-library/react'
import { NextIntlClientProvider } from 'next-intl'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'
import { telamonjsMessages } from '../i18n/messages'
import { Toaster } from './sonner'

vi.unmock('./sonner')

describe('Toaster: the name of its region', () => {
  it.each([
    ['pt-BR', /^Notificações/],
    ['en', /^Notifications/],
    ['es', /^Notificaciones/],
  ] as const)('%s', (locale, name) => {
    render(
      <NextIntlClientProvider locale={locale} messages={telamonjsMessages[locale]}>
        <Toaster />
      </NextIntlClientProvider>
    )
    expect(screen.getByRole('region', { name })).toBeInTheDocument()
  })

  it("the app's own wins", () => {
    render(<Toaster containerAriaLabel='Alerts' />)
    expect(screen.getByRole('region', { name: /^Alerts/ })).toBeInTheDocument()
  })

  it('works outside an intl provider', async () => {
    // not through `render`: the test setup puts a provider around it
    const box = document.body.appendChild(document.createElement('div'))
    const root = createRoot(box)
    await act(async () => root.render(<Toaster />))
    expect(screen.getByRole('region', { name: /^Notifications/ })).toBeInTheDocument()
    await act(async () => root.unmount())
    box.remove()
  })
})
