'use client'

import { useTheme } from 'next-themes'
import { Toaster as Sonner } from 'sonner'
import { useTelamonjsT } from '../i18n/use-t'

type ToasterProps = React.ComponentProps<typeof Sonner>

/** `undefined` (sonner's own, in English) outside an intl provider: the toasts still work there. */
function useRegionName(): string | undefined {
  try {
    return useTelamonjsT()('shell.toasts')
  } catch {
    return undefined
  }
}

const Toaster = ({ ...props }: ToasterProps) => {
  const { theme = 'system' } = useTheme()
  const containerAriaLabel = useRegionName()

  return (
    <Sonner
      theme={theme as ToasterProps['theme']}
      className='toaster group'
      containerAriaLabel={containerAriaLabel}
      toastOptions={{
        classNames: {
          toast:
            'group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg',
          description: 'group-[.toast]:text-muted-foreground',
          actionButton:
            'group-[.toast]:bg-primary group-[.toast]:text-primary-foreground',
          cancelButton:
            'group-[.toast]:bg-muted group-[.toast]:text-muted-foreground',
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
