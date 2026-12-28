'use client'

import type { ReactNode } from 'react'
import { ActionButton } from '../data/DataTableActions'
import { actionGranted, actionVisible } from '../data/action-access'
import type { CustomAction, DataTableActionsConfig } from '../../types/actions'

/** An action of the footer of a view dialog: a row action, without `position`. At the right, unless `footer: 'start'`. */
export type PortalFooterAction<T> = Omit<CustomAction<T>, 'position'>

/**
 * Phone: equal buttons that share the row while their labels fit, and go to another line when they
 * do not (a disabled one with a tooltip sits in a span).
 */
export const PHONE_FOOTER_ROW =
  'max-md:[&>*]:max-w-full max-md:[&>*]:flex-1 max-md:[&_button>span]:truncate max-md:[&_button]:h-11 max-md:[&_button]:w-full'

/** The actions that this record shows, by where they go. */
export function footerActionsOf<T>(
  actions: PortalFooterAction<T>[] | undefined,
  record: T | null,
  can: ((permission: string) => boolean) | undefined
) {
  const shown = record
    ? (actions ?? []).filter(
        a => actionGranted(a.permission, undefined, undefined, can) && actionVisible(a, record)
      )
    : []
  return {
    start: shown.filter(a => a.footer === 'start'),
    end: shown.filter(a => a.footer !== 'start'),
  }
}

/** Buttons of `actions` for a record, with the behavior of the row's (reason, confirmation, progress). */
export function footerButtons<T>(
  actions: PortalFooterAction<T>[],
  record: T,
  onDone: DataTableActionsConfig<T>['onAfterAction']
): ReactNode {
  const row = record as T & { id: string }
  return actions.map(action => (
    // eslint-disable-next-line telamonjs-accessibility/button-accessibility -- ActionButton names its own Button (see DataTableActions)
    <ActionButton
      // another record: no question left open, no progress of the previous one
      key={`${row.id}-${action.id}`}
      action={{ variant: 'default', size: 'default', ...action }}
      row={row}
      actionId={action.id}
      onActionComplete={onDone}
    />
  ))
}
