import { Module } from '@nestjs/common'
import { CONTROLLERS, PROVIDERS } from './generated'
import { TerritoriesService } from './territories.service'

/** Created once by `telamonjs generate module`: add hand-written controllers and providers here. */
@Module({ controllers: [...CONTROLLERS], providers: [...PROVIDERS], exports: [TerritoriesService] })
export class TerritoriesModule {}
