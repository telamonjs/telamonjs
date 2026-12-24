import { msg, type I18nText } from '../i18n/msg'
import type { ToolbarFilterConfig, ToolbarFilterOption } from '../types/crud'

/** What `activeFilter()` lets you override. */
export interface ActiveFilterOptions
  extends Partial<Pick<ToolbarFilterConfig, 'label' | 'defaultValue' | 'displayMode' | 'className'>> {
  /**
   * Option wording, each falling back to the library message — e.g.
   * `{ all: 'Todas', active: 'Ativas', inactive: 'Inativas' }` for a feminine noun.
   */
  labels?: { all?: I18nText; active?: I18nText; inactive?: I18nText }
  /**
   * Value of the "All" option (default `'all'`), dropped from the query. Set it
   * to keep a legacy value your API or old links use, e.g. `'todos'`.
   */
  allValue?: string
  /**
   * An array replaces the generated options; a function receives them and
   * returns the list to use — e.g. to add a `dot` color per option.
   */
  options?: ToolbarFilterOption[] | ((options: ToolbarFilterOption[]) => ToolbarFilterOption[])
}

/**
 * Toolbar filter preset for a boolean "active" column: All / Active / Inactive,
 * labelled by the library messages. Sends `?<key>=true|false` (what a
 * `'boolean'` filter of `@telamonjs/data` parses) and nothing for
 * "All" (`allValue: 'all'`).
 *
 * ```ts
 * list: { toolbar: { filters: [activeFilter('ativo', { defaultValue: 'true' })] } }
 * ```
 */
export function activeFilter(
  key = 'active',
  { labels = {}, allValue = 'all', options, ...rest }: ActiveFilterOptions = {}
): ToolbarFilterConfig & { options: ToolbarFilterOption[] } {
  const generated: ToolbarFilterOption[] = [
    { value: allValue, label: labels.all ?? msg('telamonjs.list.all') },
    { value: 'true', label: labels.active ?? msg('telamonjs.list.activeFilterActive') },
    { value: 'false', label: labels.inactive ?? msg('telamonjs.list.activeFilterInactive') },
  ]
  return {
    key,
    label: msg('telamonjs.list.activeFilterLabel'),
    allValue,
    options: typeof options === 'function' ? options(generated) : (options ?? generated),
    ...rest,
  }
}
