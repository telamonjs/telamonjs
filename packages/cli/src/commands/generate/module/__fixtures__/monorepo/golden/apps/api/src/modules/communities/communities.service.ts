import { Injectable } from '@nestjs/common'
import { CommunitiesServiceBase } from './generated/communities.service.base'

/**
 * Business rules of communities. Created once by `telamonjs generate module`
 * and never rewritten: override the hooks of CommunitiesServiceBase (beforeCreate,
 * beforeUpdate, beforeDelete, scope, listWhere, toOutput, findParent) or any public method.
 */
@Injectable()
export class CommunitiesService extends CommunitiesServiceBase {}
