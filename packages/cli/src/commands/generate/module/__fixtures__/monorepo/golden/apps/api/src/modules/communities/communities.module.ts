import { Module } from '@nestjs/common'
import { CONTROLLERS, PROVIDERS } from './generated'
import { CommunitiesService } from './communities.service'

/** Created once by `telamonjs generate module`: add hand-written controllers and providers here. */
@Module({ controllers: [...CONTROLLERS], providers: [...PROVIDERS], exports: [CommunitiesService] })
export class CommunitiesModule {}
