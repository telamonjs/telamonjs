import type { AbstractIntlMessages } from 'next-intl'
import type { TelamonjsLocale } from './locales'
import { telamonjsMessages, type TelamonjsMessages } from './messages'

const isTree = (value: unknown): value is AbstractIntlMessages =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

function deepMerge(base: AbstractIntlMessages, over: AbstractIntlMessages): AbstractIntlMessages {
  const merged: AbstractIntlMessages = { ...base }
  for (const [key, value] of Object.entries(over)) {
    // A JSON `__proto__` key is an own property; assigning it would swap the prototype
    if (key === '__proto__') continue
    const current = merged[key]
    merged[key] = isTree(current) && isTree(value) ? deepMerge(current, value) : value
  }
  return merged
}

/**
 * The library's messages for `locale` with the app's merged in key by key, for
 * next-intl's `getRequestConfig`. The app can replace one library text and keep
 * the rest of the `telamonjs` namespace, which a plain spread would drop:
 *
 * ```ts
 * // messages/pt-BR.json: { "telamonjs": { "list": { "empty": "Nada por aqui" } }, "users": { … } }
 * return { locale, timeZone, messages: mergeTelamonjsMessages(locale, app) }
 * ```
 */
export function mergeTelamonjsMessages<T extends AbstractIntlMessages = AbstractIntlMessages>(
  locale: TelamonjsLocale,
  appMessages?: T
): TelamonjsMessages & T {
  const library = telamonjsMessages[locale]
  return (appMessages ? deepMerge(library, appMessages) : library) as TelamonjsMessages & T
}
