import { SetMetadata } from '@nestjs/common';
import type { UserRole } from '@fixloop/shared-types';

export const ROLES_METADATA_KEY = 'fixloop_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_METADATA_KEY, roles);
