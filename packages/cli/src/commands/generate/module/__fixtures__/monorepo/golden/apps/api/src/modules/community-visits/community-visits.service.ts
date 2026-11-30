import { Injectable } from '@nestjs/common'
import { CommunityVisitsServiceBase } from './generated/community-visits.service.base'

/**
 * Business rules of community-visits. Created once by `telamonjs generate module`
 * and never rewritten: override the hooks of CommunityVisitsServiceBase (beforeCreate,
 * beforeUpdate, beforeDelete, scope, listWhere, toOutput, findParent) or any public method.
 */
@Injectable()
export class CommunityVisitsService extends CommunityVisitsServiceBase {}
