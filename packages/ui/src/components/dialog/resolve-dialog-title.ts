import type { I18nText } from '../../i18n/msg'
import type { useText } from '../../i18n/use-t'

/** Resolves a DialogConfig `title` slot: the item-fn form stays a function (the dialog
 * components call it after fetching); the I18nText form resolves once at this boundary. */
export function resolveDialogTitle<T>(
  title: I18nText | ((item: T) => I18nText),
  text: ReturnType<typeof useText>
): string | ((item: T) => string) {
  return typeof title === 'function' ? item => text(title(item)) ?? '' : (text(title) ?? '')
}
