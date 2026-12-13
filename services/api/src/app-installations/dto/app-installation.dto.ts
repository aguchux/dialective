import { Transform, Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { PushPlatform } from '@dialectiva/db';

/** What the mobile app reports about its installation (no names or identifiers beyond its own id). */
export class ReportAppInstallationDto {
  /** Random UUID the app generates once per install and keeps on the device. */
  @IsUUID()
  installationId!: string;

  @IsEnum(PushPlatform)
  platform!: PushPlatform;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  appVersion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  buildVersion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  osVersion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  deviceModel?: string;
}

export class ListAppInstallationsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 25;

  /** Matches the user's name or email (case-insensitive). */
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MaxLength(200)
  search?: string;

  @IsOptional()
  @IsEnum(PushPlatform)
  platform?: PushPlatform;
}
