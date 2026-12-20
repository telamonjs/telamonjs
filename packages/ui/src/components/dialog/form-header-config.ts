import type { DialogHeaderConfig } from '../../types/dialog-header'

/**
 * Header config for a create/edit FORM: the same as the view's, without the
 * stats cards — in a form they repeat the fields being edited and show the
 * saved value while the user types a new one
 */
export function formHeaderConfig<T>(
  config: DialogHeaderConfig<T>,
  helpKey?: string
): DialogHeaderConfig<T> {
  return config.stats || helpKey !== undefined
    ? { ...config, stats: undefined, helpKey: helpKey ?? config.helpKey }
    : config
}
