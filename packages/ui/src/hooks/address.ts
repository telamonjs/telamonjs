/**
 * Writes of the address bar without a navigation, for the state the page itself shows (an open
 * dialog, a filter). Next 15 and 16 patch `history.pushState/replaceState` alike: a call is followed
 * (`useSearchParams` changes, no request) and drops the navigation in flight, unless its state carries
 * Next's own mark (`__NA`), which it takes for one of its own calls and ignores.
 * @internal
 */

/** Where the app's router takes `href`: it adds the base path, `window.location` has it */
export const appUrl = (href: string) =>
  new URL(href.startsWith('/') ? (process.env.__NEXT_ROUTER_BASEPATH ?? '') + href : href, window.location.href)

/** The page a navigation to another one started from, while that one loads */
let leavingFrom: string | null = null

/** The user is on the way to another page: only a push (a newer choice) may cancel that */
export const isLeaving = () => leavingFrom === window.location.pathname

/** A link or `router.push` to `pathname` started (or, without one, the wait is over) */
export function setLeaving(pathname?: string) {
  const from = window.location.pathname
  leavingFrom = pathname !== undefined && pathname !== from ? from : null
}

/** The link of a click that leaves the tab where it is: no modifier, no new tab, no download */
export function clickedLink(e: MouseEvent): HTMLAnchorElement | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null
  const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
  if (!link || link.hasAttribute('download') || !/^(_self)?$/i.test(link.target)) return null
  return /^https?:$/.test(link.protocol) ? link : null
}

const onClick = (e: MouseEvent) => setLeaving(clickedLink(e)?.pathname)

let watchers = 0
/**
 * Watches the links while `LeavingRouter` is mounted (from the first load: the user may click before
 * the list that writes the address is there) or, in an app without it, a hook that writes the
 * address. In the capture phase: the same click may also close the dialog the link is in.
 */
export function trackLeaving(): () => void {
  if (watchers++ === 0) {
    leavingFrom = null
    window.addEventListener('click', onClick, true)
  }
  return () => {
    if (--watchers === 0) window.removeEventListener('click', onClick, true)
  }
}

/** Next patches the history in an effect: the effects of the page's first load run before it */
export const nextFollowsHistory = () => Object.hasOwn(window.history, 'pushState')

export function writeAddress(url: URL, { push = false }: { push?: boolean } = {}) {
  // A late write (a debounced search, a dialog closing) must not cancel the link the user clicked:
  // it goes to the entry they are leaving, unseen by Next. A push is the user's newer choice.
  const leaving = !push && isLeaving()
  if (push) leavingFrom = null
  // Before the patch, Next's state has to stay in the entry, or Back does nothing there
  const state: unknown = leaving || !nextFollowsHistory() ? window.history.state : null
  window.history[push ? 'pushState' : 'replaceState'](state, '', url)
}
