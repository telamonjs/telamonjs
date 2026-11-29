'use client'

import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTelamonjsT } from '../i18n/use-t'
import { Button } from '../ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu'
import { cn } from '../utils'

export interface ThemeToggleProps {
  className?: string
  /**
   * `'toggle'` (default): one button flips light/dark. `'menu'`: the button opens
   * Light / Dark / System, where System follows `prefers-color-scheme`
   * (next-themes `setTheme('system')`, needs `enableSystem`).
   */
  mode?: 'toggle' | 'menu'
}

/**
 * Light/dark switch for the header. Drives the next-themes provider that
 * `AppProviders` mounts (same instance as the exported `useTheme`), so the
 * choice persists in `localStorage` and the first visit follows
 * `prefers-color-scheme` when `enableSystem` is on.
 *
 * Both icons are always rendered and the `dark` class on `<html>` (applied by
 * next-themes before paint) shows one, so server and client HTML match: no
 * mounted-state placeholder, no hydration warning.
 *
 * @example
 * ```tsx
 * <AdminShell menuConfig={menuConfig} themeToggle>{children}</AdminShell>
 * // or anywhere else
 * <ThemeToggle />
 * <ThemeToggle mode='menu' /> // Light / Dark / System
 * ```
 */
export function ThemeToggle({ className, mode = 'toggle' }: ThemeToggleProps) {
  const { theme, resolvedTheme, setTheme } = useTheme()
  const t = useTelamonjsT()
  const label = t('shell.toggleTheme')

  const button = (
    <Button
      type='button'
      variant='ghost'
      size='icon'
      aria-label={label}
      title={label}
      onClick={mode === 'toggle' ? () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark') : undefined}
      className={cn('text-muted-foreground hover:text-foreground', className)}
    >
      <Sun className='h-5 w-5 dark:hidden' aria-hidden='true' />
      <Moon className='hidden h-5 w-5 dark:block' aria-hidden='true' />
    </Button>
  )
  if (mode === 'toggle') return button

  const choices = [
    { value: 'light', label: t('shell.theme.light'), Icon: Sun },
    { value: 'dark', label: t('shell.theme.dark'), Icon: Moon },
    { value: 'system', label: t('shell.theme.system'), Icon: Monitor },
  ]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{button}</DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {choices.map(({ value, label: text, Icon }) => (
            <DropdownMenuRadioItem key={value} value={value} className='gap-2'>
              <Icon className='h-4 w-4' aria-hidden='true' />
              {text}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
