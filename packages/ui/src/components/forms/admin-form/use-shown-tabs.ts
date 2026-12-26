'use client'

import { useCallback, useSyncExternalStore } from 'react'
import type { FieldValues, UseFormReturn } from 'react-hook-form'
import type { FormSection } from '../../../types/forms/admin-form'
import { visibleFields } from './visibility'

/**
 * The tabs of a form that show something, by their index in `sections`. The form renders again
 * when one comes or goes, not on every value.
 */
export function useShownTabs(
  form: UseFormReturn<FieldValues>,
  sections: readonly FormSection[] | undefined,
  id: string | undefined
): number[] {
  // The snapshot is a string, so that React compares it by value
  const snapshot = () => {
    const values = form.getValues()
    return (sections ?? [])
      .flatMap((section, i) => {
        const empty = section.fields.length === 0
        return empty || visibleFields(section, values, id).some(f => f.type !== 'space') ? [i] : []
      })
      .join()
  }
  const subscribe = useCallback(
    (notify: () => void) => {
      const subscription = form.watch(notify)
      return () => subscription.unsubscribe()
    },
    [form]
  )
  const shown = useSyncExternalStore(subscribe, snapshot, snapshot)
  return shown === '' ? [] : shown.split(',').map(Number)
}
