import { Body, Controller, Get, Inject, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthClaims } from '@fixloop/shared-types';
import { JwtAuthGuard } from '../auth/auth.guard';
import { CurrentUser } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { CreateOrgDto, CreateOrgUserDto, UpdateOrgSettingsDto } from './org.dto';
import { OrgService } from './org.service';

@ApiTags('org')
@Controller('orgs')
export class OrgController {
  constructor(@Inject(OrgService) private readonly orgService: OrgService) {}

  @Post()
  @ApiOperation({ summary: 'Onboard a new organization and initial manager user' })
  createOrganization(@Body() dto: CreateOrgDto) {
    return this.orgService.createOrganization(dto);
  }

  @Get('current')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get the authenticated user’s current organization' })
  getCurrentOrganization(@CurrentUser() user: AuthClaims) {
    return this.orgService.getCurrentOrganization(user);
  }

  @Patch('current/settings')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Update tenant configuration settings (manager/admin only)' })
  updateSettings(@CurrentUser() user: AuthClaims, @Body() dto: UpdateOrgSettingsDto) {
    return this.orgService.updateSettings(user, dto);
  }

  @Get('current/users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List users within the current tenant organization' })
  listUsers(@CurrentUser() user: AuthClaims) {
    return this.orgService.listUsers(user);
  }

  @Post('current/users')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('manager', 'admin')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Create a user inside the current tenant organization' })
  createUser(@CurrentUser() user: AuthClaims, @Body() dto: CreateOrgUserDto) {
    return this.orgService.createUser(user, dto);
  }
}
