import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  SITE_TYPES,
  SUPPORTED_LOCALES,
  USER_ROLES,
  type SiteType,
  type SupportedLocale,
  type UserRole,
} from '@fixloop/shared-types';
import {
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
  MinLength,
} from 'class-validator';

export class CreateOrgDto {
  @ApiProperty({ example: 'Sunrise Hostel Campus' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty({ example: 'sunrise-hostel' })
  @IsString()
  @Matches(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, {
    message: 'slug must be 3-50 lowercase alphanumeric characters or hyphens',
  })
  slug: string;

  @ApiPropertyOptional({ enum: SITE_TYPES, default: 'college_hostel' })
  @IsOptional()
  @IsIn(SITE_TYPES)
  siteType?: SiteType;

  @ApiProperty({ example: 'Priya Nair' })
  @IsString()
  @IsNotEmpty()
  managerName: string;

  @ApiProperty({ example: 'manager@sunrisehostel.in' })
  @IsEmail()
  managerEmail: string;

  @ApiProperty({ example: 'StrongPass123!' })
  @IsString()
  @MinLength(8)
  managerPassword: string;
}

export class UpdateOrgSettingsDto {
  @ApiPropertyOptional({ enum: SUPPORTED_LOCALES })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  defaultLocale?: SupportedLocale;

  @ApiPropertyOptional({ minimum: 1, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  alertBudgetPerSitePerDay?: number;

  @ApiPropertyOptional({ minimum: 10, maximum: 100 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(100)
  repairReplaceThresholdPct?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 168 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(168)
  verificationWindowHours?: number;
}

export class CreateOrgUserDto {
  @ApiProperty({ enum: USER_ROLES })
  @IsIn(USER_ROLES)
  role: UserRole;

  @ApiProperty({ example: 'Ramesh Kumar' })
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiPropertyOptional({ example: '+919876543211' })
  @IsOptional()
  @Matches(/^\+?[1-9]\d{7,14}$/)
  phone?: string;

  @ApiPropertyOptional({ example: 'ramesh@sunrisehostel.in' })
  @IsOptional()
  @IsEmail()
  email?: string;

  @ApiPropertyOptional({ example: 'TechPass123!' })
  @IsOptional()
  @IsString()
  @MinLength(8)
  password?: string;

  @ApiPropertyOptional({ enum: SUPPORTED_LOCALES, default: 'en' })
  @IsOptional()
  @IsIn(SUPPORTED_LOCALES)
  locale?: SupportedLocale;
}
