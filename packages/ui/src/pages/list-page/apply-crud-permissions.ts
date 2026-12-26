import {
  crudChecker,
  crudGranted,
} from '../../components/data/action-access'
import type { DataTableActionsConfig } from '../../types/actions'
import type {
  CrudConfigWithAnyForm,
  CrudPermissions,
  DialogsConfig,
} from '../../types/crud'

type Operation = Exclude<keyof CrudPermissions, 'can' | 'failClosed'>

const OPERATIONS = ['create', 'edit', 'delete', 'view', 'export'] as const

// Configs already warned about (dev only): once per config object, not per render.
const warned = new WeakSet<object>()

/**
 * Dev-only: `permissions` declares operations but nothing can check them, so
 * the gate is open — usually an app that forgot `can`/`userPermissions`.
 */
function warnUnchecked<TData>(
  config: CrudConfigWithAnyForm<TData>,
  permissions: CrudPermissions,
  checked: boolean
): void {
  if (process.env.NODE_ENV === 'production') return
  if (checked || permissions.failClosed || warned.has(config)) return
  if (!OPERATIONS.some(op => permissions[op])) return
  warned.add(config)
  console.warn(
    `[telamonjs] CrudConfig "${config.module.name}" declares permissions but has no way to check them ` +
      '(neither permissions.can, actionsConfig.can, actionsConfig.userPermissions nor a PermissionsProvider can): every operation is allowed. ' +
      'Pass a checker, or set permissions.failClosed to deny until one exists.'
  )
}

/**
 * Applies `config.permissions` (and the absence of `config.form`) once, where
 * every ListPage surface reads from:
 *
 * - no `form` drops `dialogs.edit` and `dialogs.create`, unless it has `renderContent`;
 * - a denied create/edit/view drops `dialogs.<op>` — no "New" button, no row
 *   edit/view injection, no footer Edit, no `?create=1` / `?edit=` deep link;
 * - the row view/edit/delete (configured, or injected by a dialog) inherit
 *   `permissions.<op>` unless they declare their own `permission`;
 * - a denied create drops `list.onAdd`;
 * - a denied export turns off `list.enableExport` and `list.onExport`;
 * - `permissions.can` becomes `actionsConfig.can` unless that one is set;
 * - with neither (nor `userPermissions`), `fallback` — the
 *   `PermissionsProvider` checker — takes that place;
 * - with no checker at all, `permissions.failClosed` makes that `can` deny
 *   everything; without `failClosed` the gate stays open and a development
 *   warning names the config (once).
 *
 * With a form and without `config.permissions` the inputs come back untouched.
 *
 * @internal
 */
export function applyCrudPermissions<TData>(
  config: CrudConfigWithAnyForm<TData>,
  actionsConfig: DataTableActionsConfig<TData> | undefined,
  fallback?: (permission: string) => boolean
): {
  dialogs: DialogsConfig<TData> | undefined
  actionsConfig: DataTableActionsConfig<TData> | undefined
  list: CrudConfigWithAnyForm<TData>['list']
} {
  const { permissions, form, dialogs: allDialogs, list } = config
  // No form: no create/edit dialog to open, but a create with content of the app
  const withForm =
    form || !allDialogs
      ? allDialogs
      : { ...allDialogs, create: allDialogs.create?.renderContent && allDialogs.create, edit: undefined }
  if (!permissions) return { dialogs: withForm, actionsConfig, list }

  // Checked against the actionsConfig this list actually uses
  const access = { permissions, actionsConfig }
  const can = crudChecker(access, fallback)
  warnUnchecked(config, permissions, Boolean(can || actionsConfig?.userPermissions))
  const allowed = (op: Operation) => crudGranted(access, op, fallback)
  const dialogs = withForm && {
    ...withForm,
    create: allowed('create') ? withForm.create : undefined,
    edit: allowed('edit') ? withForm.edit : undefined,
    view: allowed('view') ? withForm.view : undefined,
  }

  const standard = { ...actionsConfig?.standard }
  for (const op of ['view', 'edit', 'delete'] as const) {
    const entry = standard[op]
    const required = permissions[op]
    // useListPageActions injects the row view/edit when the dialog exists
    const injected = op !== 'delete' && Boolean(dialogs?.[op])
    if (!required || entry === false || (!entry && !injected)) continue
    const own = typeof entry === 'object' ? entry : {}
    standard[op] = { ...own, permission: own.permission ?? required }
  }

  const noAdd = Boolean(list.onAdd) && !allowed('create')
  const noExport = !allowed('export')

  return {
    dialogs,
    list: noAdd || noExport
      ? { ...list, ...(noAdd && { onAdd: undefined }), ...(noExport && { enableExport: false, onExport: undefined }) }
      : list,
    actionsConfig: {
      ...actionsConfig,
      standard,
      can,
    },
  }
}
