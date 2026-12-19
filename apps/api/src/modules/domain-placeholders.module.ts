import { Module } from '@nestjs/common';

/**
 * Modular monolith domain boundaries reserved for Phases 1–4.
 * Each module keeps clear vertical isolation inside the single NestJS deployable.
 */
@Module({})
export class LocationsModule {}

@Module({})
export class AssetsModule {}

@Module({})
export class ComplaintsModule {}

@Module({})
export class WorkordersModule {}

@Module({})
export class RepairProofModule {}

@Module({})
export class PassportModule {}

@Module({})
export class PulseModule {}

@Module({})
export class RiskModule {}

@Module({})
export class PlannerModule {}

@Module({})
export class NotificationsModule {}
