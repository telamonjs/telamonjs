import type { I18nText } from '../../i18n/msg'
import { useTelamonjsT, type useText } from '../../i18n/use-t'

/** Resolves a DialogConfig `title` slot: the item-fn form stays a function (the dialog
 * components call it after fetching); the I18nText form resolves once at this boundary. */
export function resolveDialogTitle<T>(
  title: I18nText | ((item: T) => I18nText),
  text: ReturnType<typeof useText>
): string | ((item: T) => string) {
  return typeof title === 'function' ? item => text(title(item)) ?? '' : (text(title) ?? '')
}

/** The title of a dialog that loads its record: the function form waits for it, and a failed
 * load says so (it is the name of the dialog for a screen reader). */
export function useRecordTitle<T>(title: string | ((item: T) => string), item: T | null | undefined, failed: boolean): string {
  const t = useTelamonjsT()
  if (typeof title !== 'function') return title
  return item ? title(item) : t(failed ? 'detail.loadError' : 'common.loading')
}

/** The title of a create dialog: the function form gets the default values of the form.
 * `null` when it needs more than they have. */
export function createTitle<T>(title: string | ((item: T) => string), defaults: Record<string, unknown> = {}): string | null {
  if (typeof title !== 'function') return title
  try {
    return title(defaults as T) || null
  } catch {
    return null
  }
}
