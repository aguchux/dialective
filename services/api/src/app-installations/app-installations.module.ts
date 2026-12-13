import { Module } from '@nestjs/common';
import {
  AdminAppInstallationsController,
  AppInstallationsController,
} from './app-installations.controller';
import { AppInstallationsService } from './app-installations.service';

@Module({
  controllers: [AppInstallationsController, AdminAppInstallationsController],
  providers: [AppInstallationsService],
})
export class AppInstallationsModule {}
