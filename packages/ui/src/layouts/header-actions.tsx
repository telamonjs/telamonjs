'use client'

import {
  createContext,
  createElement,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'
import { Button } from '../ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover'
import { cn } from '../utils'
import { observeFit } from '../utils/observe-fit'
import { getIcon } from '../utils/icon'
import { useTelamonjsT, useText } from '../i18n/use-t'
import type { I18nText } from '../i18n/msg'
import type { IconComponent } from '../types/menu'

interface HeaderActionsState {
  /** The header row does not fit: low-priority actions go to the "⋯" menu */
  collapsed: boolean
  /** The open menu's body (null while closed) */
  menu: HTMLElement | null
  closeMenu: () => void
  /** A low-priority action announces itself, so the "⋯" button shows only when there is one */
  register: () => () => void
}

const HeaderActionsContext = createContext<HeaderActionsState | null>(null)

export interface HeaderActionProps {
  /** Its name: the button's text from `sm` up, its `aria-label` and tooltip below, its row in the "⋯" menu */
  label: I18nText
  /** Icon (component or `getIcon` name): the button shows only it below `sm` */
  icon?: string | IconComponent
  onClick?: () => void
  /** Navigates instead of `onClick` */
  href?: string
  /**
   * `'low'`: when the bar does not fit (or, in a page header, squeezes the title or wraps its badges), the action moves into a "⋯" menu at
   * the end of the bar (rendered there only while the menu is open). Default `'high'`: always in the bar.
   */
  priority?: 'high' | 'low'
  /** Your own control (a clock, a bell with its popover) instead of the button; `label` names its menu row */
  children?: ReactNode
  className?: string
}

/**
 * One action of a header: `AdminShell`'s `headerActions`, or the `actions` of `AdminHeader`
 * and `DetailHeader`. Below `sm` its label drops to the
 * icon (kept as `aria-label` and tooltip); with `priority='low'` it leaves the bar
 * for a "⋯" menu while the bar does not fit. Nothing is ever removed.
 */
export function HeaderAction({ label: labelText, icon, onClick, href, priority = 'high', children, className }: HeaderActionProps) {
  const state = useContext(HeaderActionsContext)
  const text = useText()
  const label = text(labelText) ?? ''
  const low = priority === 'low'
  const register = state?.register
  useLayoutEffect(() => (low && register ? register() : undefined), [low, register])

  const Icon = typeof icon === 'string' ? getIcon(icon) : icon
  const iconNode = Icon ? createElement(Icon, { className: 'h-4 w-4' }) : null

  if (low && state?.collapsed) {
    if (!state.menu) return null
    const row = children ? (
      <div className='flex items-center justify-between gap-3 px-2 py-1.5 text-sm'>
        <span className='text-muted-foreground'>{label}</span>
        {children}
      </div>
    ) : (
      <Button
        variant='ghost'
        size='sm'
        className='h-9 w-full justify-start gap-2 px-2 font-normal'
        data-testid='header-action-menu-item'
        asChild={!!href}
        onClick={() => {
          onClick?.()
          state.closeMenu()
        }}
      >
        {href ? (
          <Link href={href}>
            {iconNode}
            {label}
          </Link>
        ) : (
          <>
            {iconNode}
            {label}
          </>
        )}
      </Button>
    )
    return createPortal(row, state.menu)
  }

  if (children) return <>{children}</>
  const content = (
    <>
      {iconNode}
      <span className={cn(iconNode && 'hidden sm:inline')}>{label}</span>
    </>
  )
  return (
    <Button
      variant='ghost'
      size='sm'
      className={cn('h-9 shrink-0 gap-1.5 px-2 sm:px-3', className)}
      aria-label={label}
      title={label}
      asChild={!!href}
      onClick={onClick}
    >
      {href ? <Link href={href}>{content}</Link> : content}
    </Button>
  )
}

/**
 * The actions end of a top bar or page header (internal): measures the row it sits in and,
 * while it does not fit, moves the `priority='low'` `HeaderAction`s into a "⋯" menu.
 * `trailing` comes after that menu.
 */
export function HeaderActionsBar({
  children,
  trailing,
  className,
}: {
  children: ReactNode
  trailing?: ReactNode
  className?: string
}) {
  const t = useTelamonjsT()
  const ref = useRef<HTMLDivElement>(null)
  const [lows, setLows] = useState(0)
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState<HTMLElement | null>(null)
  const collapsed = useRowOverflow(ref)
  const [state] = useState(() => ({
    register: () => {
      setLows(n => n + 1)
      return () => setLows(n => n - 1)
    },
  }))
  const showMenu = collapsed && lows > 0

  return (
    <HeaderActionsContext.Provider
      value={{ collapsed, menu: open ? menu : null, closeMenu: () => setOpen(false), register: state.register }}
    >
      <div ref={ref} data-collapsed={collapsed || undefined} className={cn('flex shrink-0 items-center gap-1 sm:gap-2', className)}>
        {children}
        {showMenu && (
          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button
                variant='ghost'
                size='sm'
                className='h-9 w-9 shrink-0 p-0'
                aria-label={t('list.moreActions')}
                title={t('list.moreActions')}
                data-testid='header-actions-more'
              >
                <MoreHorizontal className='h-4 w-4' />
              </Button>
            </PopoverTrigger>
            <PopoverContent align='end' className='w-auto min-w-48 p-1'>
              <div ref={setMenu} className='flex flex-col' />
            </PopoverContent>
          </Popover>
        )}
        {trailing}
      </div>
    </HeaderActionsContext.Provider>
  )
}

/** The width a truncated `[data-fit-title]` is entitled to; a shorter title needs only its own */
const TITLE_MIN_WIDTH = 160

/**
 * How many px the row lacks: what overflows, plus what its title is short of or what
 * its `[data-fit-line]` (title and badges, `gap-x-2`) needs to stay on one line
 */
function missingWidth(row: HTMLElement): number {
  const title = row.querySelector<HTMLElement>('[data-fit-title]')
  const squeezed = title ? Math.min(title.scrollWidth, TITLE_MIN_WIDTH) - title.clientWidth : 0
  const line = row.querySelector<HTMLElement>('[data-fit-line]')
  // fractional widths: rounded ones add up to more than a line that fits exactly
  const width = (el: Element) => el.getBoundingClientRect().width
  const room = line ? width(line) : 0 // 0: not on screen (a kept-alive tab)
  const wrapped = line && room ? [...line.children].reduce((sum, el) => sum + width(el) + 8, -8) - room : 0
  return row.scrollWidth - row.clientWidth + Math.max(0, squeezed, wrapped)
}

/**
 * Whether the row holding `ref` (its parent) is wider than its box, or fits only
 * by squeezing its title or wrapping its badges. It turns true when that happens and false once the box
 * is as wide as the content needed; measured after every render, on resize and
 * when the content changes.
 */
function useRowOverflow(ref: React.RefObject<HTMLElement | null>): boolean {
  const [collapsed, setCollapsed] = useState(false)
  const needed = useRef(0)
  const current = useRef(false)
  const measure = useRef(() => {})
  useLayoutEffect(() => {
    measure.current = () => {
      const row = ref.current?.parentElement
      // Moving an action takes away the menu that is open on it: wait until it closes
      if (!row || ref.current?.querySelector('[aria-haspopup][aria-expanded="true"]')) return
      const missing = current.current ? 0 : missingWidth(row)
      if (missing > 1) {
        needed.current = row.clientWidth + missing
        current.current = true
        setCollapsed(true)
      } else if (current.current && row.clientWidth >= needed.current) {
        current.current = false
        setCollapsed(false)
      }
    }
    measure.current()
  })
  useLayoutEffect(() => {
    const row = ref.current?.parentElement
    return row ? observeFit(row, () => measure.current()) : undefined
  }, [ref])
  return collapsed
}
