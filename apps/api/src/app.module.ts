import { type MiddlewareConsumer, Module, type NestModule } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AppVersionMiddleware } from './common/middleware/app-version.middleware';
import { DatabaseModule } from './database/database.module';
import { HealthController } from './health/health.controller';
import {
  AssetsModule,
  ComplaintsModule,
  LocationsModule,
  NotificationsModule,
  PassportModule,
  PlannerModule,
  PulseModule,
  RepairProofModule,
  RiskModule,
  WorkordersModule,
} from './modules/domain-placeholders.module';
import { OrgModule } from './org/org.module';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    OrgModule,
    LocationsModule,
    AssetsModule,
    ComplaintsModule,
    WorkordersModule,
    RepairProofModule,
    PassportModule,
    PulseModule,
    RiskModule,
    PlannerModule,
    NotificationsModule,
  ],
  controllers: [HealthController],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(AppVersionMiddleware).forRoutes('*');
  }
}
