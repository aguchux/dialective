import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@dialectiva/db';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { AccessTokenClaims } from '../auth/jwt.util';
import { JwtAuthGuard } from '../auth/strategies/jwt-auth.guard';
import { UserThrottlerGuard } from '../common/guards/user-throttler.guard';
import { CreateSystemUpdateDto } from './dto/create-system-update.dto';
import { RegisterPushDeviceDto, UnregisterPushDeviceDto } from './dto/register-push-device.dto';
import { UpdateSystemUpdateDto } from './dto/update-system-update.dto';
import { NotificationsService } from './notifications.service';
import { PushService } from './push.service';

@Controller('notifications')
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly push: PushService,
  ) {}

  @Get()
  list(@CurrentUser() user: AccessTokenClaims, @Query('page') page?: string) {
    return this.notifications.listForUser(user.sub, page ? Number(page) : 1);
  }

  @Get('banner')
  listBanner() {
    return this.notifications.listBannerUpdates();
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AccessTokenClaims, @Param('id') id: string) {
    return this.notifications.markRead(user.sub, id);
  }

  @Post('read-all')
  markAllRead(@CurrentUser() user: AccessTokenClaims) {
    return this.notifications.markAllRead(user.sub);
  }

  // Mobile app: register this device's Expo push token for the signed-in
  // trainer. Idempotent; re-registering moves the token to the caller.
  @Put('push-devices')
  @UseGuards(UserThrottlerGuard)
  @Throttle({ default: { limit: 30, ttl: 60 * 60 * 1000 } })
  registerPushDevice(@CurrentUser() user: AccessTokenClaims, @Body() dto: RegisterPushDeviceDto) {
    return this.push.registerDevice(user.sub, dto);
  }

  // Called on sign-out, before /auth/logout. POST, not DELETE, because the
  // token travels in the body. Only removes the caller's own token.
  @Post('push-devices/remove')
  @HttpCode(200)
  unregisterPushDevice(
    @CurrentUser() user: AccessTokenClaims,
    @Body() dto: UnregisterPushDeviceDto,
  ) {
    return this.push.unregisterDevice(user.sub, dto.token);
  }
}

@Controller('notifications/admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN)
export class NotificationsAdminController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get('updates')
  listUpdates() {
    return this.notifications.listAdminUpdates();
  }

  @Post('updates')
  createUpdate(@CurrentUser() user: AccessTokenClaims, @Body() dto: CreateSystemUpdateDto) {
    return this.notifications.createManualUpdate(user.sub, dto);
  }

  @Patch('updates/:id')
  editUpdate(@Param('id') id: string, @Body() dto: UpdateSystemUpdateDto) {
    return this.notifications.updateUpdate(id, dto);
  }

  @Delete('updates/:id')
  deleteUpdate(@Param('id') id: string) {
    return this.notifications.deleteUpdate(id);
  }
}
