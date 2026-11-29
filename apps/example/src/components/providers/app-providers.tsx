'use client'

import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { AbstractIntlMessages } from 'next-intl'
import { AppProviders as TelamonjsProviders, setIconResolver } from '@telamonjs/ui'
import { iconRegistry } from '@/lib/icons'
import { currency, locales, type AppLocale } from '@/i18n/config'

// Runs once at module load (client): string icon names in menuConfig,
// headerConfig and TabItem resolve against this app's registry first.
setIconResolver((name) => iconRegistry[name])

interface AppProvidersProps {
  children: React.ReactNode
  locale: AppLocale
  messages: AbstractIntlMessages
  timeZone: string
}

export function AppProviders({ children, locale, messages, timeZone }: AppProvidersProps) {
  // useState (not module scope) -- one QueryClient per app instance, not
  // shared across requests/users on the server.
  const [queryClient] = useState(() => new QueryClient())

  // The library's providers: next-intl and its i18n context (zod messages in
  // the active locale included), the session, the theme, and the instant
  // tooltip of icon-only buttons. Same client in both: the outer provider
  // matters when the library is linked (`telamonjs link`).
  return (
    <QueryClientProvider client={queryClient}>
      <TelamonjsProviders
        config={{ queryClient, i18n: { locale, messages, timeZone, currency, locales } }}
      >
        {children}
      </TelamonjsProviders>
    </QueryClientProvider>
  )
}
