/** Names derived from a module (kebab-case `name`, PascalCase `model`). */
import { lowerFirst, pascalCase } from '../../utils/formatters.js'

/** `community-visits` → `community_visits` (the table name). */
export const snakeTable = (name: string) => name.replace(/-/g, '_')

/** `community-visits` → `CommunityVisits` (Nest class prefix). */
export const classPrefix = (name: string) => pascalCase(name)

/** `CommunityVisit` → `communityVisit` (the Prisma client delegate). */
export const delegate = (model: string) => lowerFirst(model)

/** `CommunityVisit` + `kind` → `COMMUNITY_VISIT_KIND` (an enum's value list). */
export const enumConst = (model: string, field: string) =>
  `${model}_${field}`.replace(/([a-z0-9])([A-Z])/g, '$1_$2').toUpperCase()
