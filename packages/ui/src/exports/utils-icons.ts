// ============================================================================
// UTILS
// ============================================================================

// Prisma Utilities
export {
  /** @deprecated Import from '@telamonjs/ui/server': server code must not import the 'use client' root. */
  buildPrismaOrderBy,
  /** @deprecated Import from '@telamonjs/ui/server': server code must not import the 'use client' root. */
  buildPrismaOrderByMulti,
} from '@telamonjs/data/prisma'

// ============================================================================
// LIB UTILITIES
// ============================================================================

export type { IconType } from '../utils/icon'

// Icon Registry (resolves string icon names → LucideIcon components)
export { getIcon, setIconResolver } from '../utils/icon'
export type { IconResolver } from '../utils/icon'

export type { IconInput } from '../utils/icon'
