import type { I18nText } from '../../i18n/msg'
import { useTelamonjsT, type useText } from '../../i18n/use-t'
import { logger } from '../../utils/logger'

/** Resolves a DialogConfig `title` slot: the item-fn form stays a function (the dialog
 * components call it after fetching); the I18nText form resolves once at this boundary. */
export function resolveDialogTitle<T>(
  title: I18nText | ((item: T) => I18nText),
  text: ReturnType<typeof useText>
): string | ((item: T) => string) {
  return typeof title === 'function' ? item => text(title(item)) ?? '' : (text(title) ?? '')
}

/** `title` for a loaded record. A function that throws (it reads a field the record came without,
 * see `HeaderBoundary`) gives `fallback`. */
export function recordTitle<T>(title: string | ((item: T) => string), item: T, fallback: string): string {
  if (typeof title !== 'function') return title
  try {
    return title(item)
  } catch (error) {
    logger.error('[Dialog] the title function threw', { error: error instanceof Error ? error : String(error) })
    return fallback
  }
}

/** The title of a dialog that loads its record: the function form waits for it, and a failed
 * load says so (it is the name of the dialog for a screen reader). */
export function useRecordTitle<T>(
  title: string | ((item: T) => string),
  item: T | null | undefined,
  failed: boolean,
  mode: 'view' | 'edit'
): string {
  const t = useTelamonjsT()
  if (typeof title !== 'function') return title
  return item ? recordTitle(title, item, t(`common.${mode}`)) : t(failed ? 'detail.loadError' : 'common.loading')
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
