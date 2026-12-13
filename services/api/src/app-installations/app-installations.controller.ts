import { Body, Controller, Get, Put, Query, UseGuards } from '@nestjs/common';
import { Role } from '@dialectiva/db';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AccessTokenClaims } from '../auth/jwt.util';
import { JwtAuthGuard } from '../auth/strategies/jwt-auth.guard';
import { AppInstallationsService } from './app-installations.service';
import { ListAppInstallationsDto, ReportAppInstallationDto } from './dto/app-installation.dto';

/** The mobile app reports its installation here on launch while signed in. */
@Controller('app-installations')
@UseGuards(JwtAuthGuard)
export class AppInstallationsController {
  constructor(private readonly installs: AppInstallationsService) {}

  @Put()
  report(@CurrentUser() user: AccessTokenClaims, @Body() dto: ReportAppInstallationDto) {
    return this.installs.report(user.sub, dto);
  }
}

/** Admin -> People -> App installs. */
@Controller('admin/app-installations')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class AdminAppInstallationsController {
  constructor(private readonly installs: AppInstallationsService) {}

  @Get()
  list(@Query() query: ListAppInstallationsDto) {
    return this.installs.list(query);
  }

  @Get('summary')
  summary() {
    return this.installs.summary();
  }
}
