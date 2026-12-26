/**
 * The exits of a page with something unsaved in it: links, `router.push`, Back and closing the tab.
 * Each form with unsaved changes is held here while it has them, and `beforeunload` is listened to
 * only then (a permanent one turns the back/forward cache off).
 * @internal
 */
import { createContext } from 'react'
import { clickedLink, setLeaving } from './address'

export interface HeldForm {
  /** The address when the changes began */
  from: URL
  /** The query params whose change takes the form off the screen, on the same page */
  params: () => readonly string[]
  /** Runs `go` if the user agrees to lose the changes */
  ask: (go: () => void) => void
  /** The user agreed, in this form or in another one */
  release: () => void
}

/** The params that keep the surrounding dialog open (`dialogs.*.urlParam`) */
export const DialogParamsContext = createContext<readonly string[]>([])

/** Marks the guard of the nearest dialog, each component under its own `id` (`useDialogDirty`) */
export const DialogDirtyContext = createContext<
  ((id: string, dirty: boolean) => void) | null
>(null)

const held = new Set<HeldForm>()
let saving = 0
const tabs: string[] = []

/** The params of the tabs on screen: a form in a dialog goes away with the tab under it */
export const tabParams = (): readonly string[] => tabs
export function holdTabParam(name: string): () => void {
  tabs.push(name)
  return () => void tabs.splice(tabs.indexOf(name), 1)
}

const pathOf = (url: URL) => url.origin + url.pathname.replace(/\/$/, '')
const leaves = (form: HeldForm, to: URL) =>
  pathOf(to) !== pathOf(form.from) ||
  form
    .params()
    .some(
      name => to.searchParams.get(name) !== form.from.searchParams.get(name)
    )

/** Asks once, whatever the number of forms. `false`: nothing to ask */
function asks(to: URL, go: () => void): boolean {
  const lost = [...held].filter(form => leaves(form, to))
  lost.at(-1)?.ask(() => {
    lost.forEach(form => form.release())
    go()
  })
  return lost.length > 0
}

/** Goes to `to` now, or once the user agrees to lose what the change takes away */
export function leave(to: URL, go: () => void) {
  // The app navigating from the submit itself (`mutations.*.onSuccess`): what was typed is saved
  if (saving || !asks(to, go)) go()
}

/** A submit under way: the app may navigate in it */
export async function whileSaving<T>(submit: () => Promise<T>): Promise<T> {
  saving++
  try {
    return await submit()
  } finally {
    saving--
  }
}

function onClick(e: MouseEvent) {
  const link = clickedLink(e)
  // The same click again, so that the link does what it does (`replace`, `scroll`, its `onClick`).
  // One that left the screen meanwhile (a menu that closed) can only be followed.
  const go = () =>
    link!.isConnected ? link!.click() : window.location.assign(link!.href)
  if (!link || !asks(new URL(link.href), go)) return
  e.preventDefault()
  e.stopImmediatePropagation()
  setLeaving()
}

function onBeforeUnload(e: BeforeUnloadEvent) {
  if (saving) return
  e.preventDefault()
  e.returnValue = ''
}

// Back and Forward cannot be stopped in every browser (WebKit loses its place in the history when
// the Navigation API cancels one), so they are undone: the browser goes, Next is not told, and it
// comes back. The API, where there is one, only says how far it went; without it, one step back.
interface Entry {
  key: string
  index: number
}
type Traversal = Event & { navigationType: string }
type NavigationApi = EventTarget & {
  currentEntry: Entry | null
  entries: () => Entry[]
}
const navigationApi = () =>
  (window as { navigation?: NavigationApi }).navigation

/** The entry of the form, from the moment the browser leaves it until it is back */
let home: Entry | null = null
let undoing = false

/** Steps from here to the form's entry. Without the Navigation API, one Back */
function stepsHome(): number {
  const here = navigationApi()?.currentEntry
  if (!home || !here) return undoing ? 0 : 1
  // The nearest one: WebKit repeats the key (and gives the first index) when an address loads twice
  const steps = navigationApi()!
    .entries()
    .flatMap((entry, index) =>
      entry.key === here.key ? [home!.index - index] : []
    )
  return steps.sort((a, b) => Math.abs(a) - Math.abs(b))[0] ?? 0
}

function onNavigate(e: Event) {
  if ((e as Traversal).navigationType === 'traverse' && !undoing)
    home = navigationApi()!.currentEntry
}

function onPopState(e: PopStateEvent) {
  const away = stepsHome()
  const wasUndoing = undoing
  if (
    !wasUndoing &&
    !asks(new URL(window.location.href), () => window.history.go(-away))
  ) {
    home = null
    return
  }
  e.stopImmediatePropagation()
  undoing = away !== 0
  if (undoing) window.history.go(away)
  else home = null
}

let watching = false
/**
 * Starts to listen to Back and Forward, for good. It has to come before Next's own listener, or the
 * form is off the screen by the time of the question: Chromium calls the `popstate` listeners in the
 * order they were added, whatever their phase. Next adds its own in an effect of its router, which
 * runs after those of the providers in the root layout (`LeavingRouter`).
 */
export function watchBack() {
  if (watching) return
  watching = true
  window.addEventListener('popstate', onPopState, true)
  navigationApi()?.addEventListener('navigate', onNavigate)
}

export function hold(form: HeldForm): () => void {
  watchBack()
  if (held.size === 0) {
    window.addEventListener('click', onClick, true)
    window.addEventListener('beforeunload', onBeforeUnload)
  }
  held.add(form)
  return () => {
    if (!held.delete(form) || held.size > 0) return
    window.removeEventListener('click', onClick, true)
    window.removeEventListener('beforeunload', onBeforeUnload)
  }
}
