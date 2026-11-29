import { Module } from '@nestjs/common'
import { CONTROLLERS, PROVIDERS } from './generated'
import { CommunityVisitsService } from './community-visits.service'

/** Created once by `telamonjs generate module`: add hand-written controllers and providers here. */
@Module({ controllers: [...CONTROLLERS], providers: [...PROVIDERS], exports: [CommunityVisitsService] })
export class CommunityVisitsModule {}
