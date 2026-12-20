'use client'

import { createContext } from 'react'

/**
 * One band of the page chrome: `AdminHeader`, the tab strip of `AdminTabs`
 * and the toolbars under them (`TabToolbar`, the `ListPage` toolbar and its
 * active-filter row). Each band keeps a 1px bottom border (never a top one)
 * and casts a soft shadow from its bottom edge. All bands share one stacking
 * order, so the next band (later in the DOM, opaque) paints over the shadow of
 * the band above it: only the last band's shadow falls on the content, also
 * when that toolbar lives inside the page content. `data-chrome-shadow="off"`
 * on any ancestor (`ShellPage chromeShadow={false}` sets it) drops the shadow.
 *
 * @internal
 */
export const PAGE_CHROME =
  'relative z-20 shadow-[0_6px_12px_-8px_rgb(0_0_0/0.14)] dark:shadow-[0_6px_12px_-8px_rgb(0_0_0/0.7)] [[data-chrome-shadow=off]_&]:!shadow-none'

/**
 * True inside `AdminTabs` (reset to false in its panels): the `ContentTabs`
 * strip right under the page header becomes a chrome band.
 *
 * @internal
 */
export const PageTabsContext = createContext(false)
