import { createElement, type ReactNode } from 'react'
import type { IconComponent } from '../../types/menu'
import { getIcon } from '../../utils/icon'

/**
 * The icon box before a page title: `AdminHeader`'s, and the title in a `ListPage` toolbar.
 * A plain function (not a component) so react-compiler doesn't treat the icon, resolved here, as
 * a JSX element type created during render.
 *
 * @internal
 */
export function headerIcon(icon: string | IconComponent | undefined, dense: boolean): ReactNode {
  if (!icon) return null
  return createElement(
    'div',
    { className: `rounded-lg bg-primary/10 shrink-0 ${dense ? 'p-1.5' : 'p-2'}` },
    createElement(typeof icon === 'string' ? getIcon(icon) : icon, {
      className: `text-primary ${dense ? 'h-4 w-4' : 'h-5 w-5'}`,
    })
  )
}
