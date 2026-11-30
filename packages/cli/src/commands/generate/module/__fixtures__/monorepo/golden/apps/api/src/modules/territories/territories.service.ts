import { Injectable } from '@nestjs/common'
import { TerritoriesServiceBase } from './generated/territories.service.base'

/**
 * Business rules of territories. Created once by `telamonjs generate module`
 * and never rewritten: override the hooks of TerritoriesServiceBase (beforeCreate,
 * beforeUpdate, beforeDelete, scope, toOutput, assertParentVisible) or any public method.
 */
@Injectable()
export class TerritoriesService extends TerritoriesServiceBase {}
