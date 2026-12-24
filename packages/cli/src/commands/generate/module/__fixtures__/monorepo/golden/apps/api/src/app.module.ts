import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler'
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'
import { Public, RequestUserInterceptor } from '@telamonjs/auth/nest'
import { HealthModule } from '@telamonjs/data/nest'
import { PrismaModule } from './common/prisma/prisma.module'
import { PrismaService } from './common/prisma/prisma.service'
import { JwtAuthGuard } from './common/guards/jwt-auth.guard'
import { PermissionsGuard } from './common/guards/permissions.guard'
import { CommunitiesModule } from './modules/communities/communities.module'
import { CommunityVisitsModule } from './modules/community-visits/community-visits.module'
import { TerritoriesModule } from './modules/territories/territories.module'
import { UsuariosModule } from './modules/usuarios/usuarios.module'
import { RolesModule } from './modules/roles/roles.module'

/**
 * AppModule — API root. Add new domain modules to `imports` following the
 * same shape as UsuariosModule (controller + service + dto/, no Prisma
 * calls outside the service).
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      { name: 'short', ttl: 1000, limit: 20 },
      { name: 'medium', ttl: 10000, limit: 100 },
      { name: 'long', ttl: 60000, limit: 300 },
    ]),
    CommunitiesModule,
    CommunityVisitsModule,
    PrismaModule,
    TerritoriesModule,
    // GET /v1/health — 200, or 503 when the database does not answer
    HealthModule.forRoot({
      decorators: [Public()],
      inject: [PrismaService],
      checks: (prisma: PrismaService) => ({ database: () => prisma.client.$queryRaw`SELECT 1` }),
    }),
    UsuariosModule,
    RolesModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    // after JwtAuthGuard (global guards run in this order): it reads request.user
    { provide: APP_GUARD, useClass: PermissionsGuard },
    // currentUser() in any service; first, so the interceptors after it can call it too
    { provide: APP_INTERCEPTOR, useClass: RequestUserInterceptor },
  ],
})
export class AppModule {}
