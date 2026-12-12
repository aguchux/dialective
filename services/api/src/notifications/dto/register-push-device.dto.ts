import { IsEnum, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { PushPlatform } from '@dialectiva/db';

/** Expo push tokens look like `ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]`. */
export const EXPO_PUSH_TOKEN_PATTERN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,}\]$/;

export class RegisterPushDeviceDto {
  @IsString()
  @MaxLength(200)
  @Matches(EXPO_PUSH_TOKEN_PATTERN, { message: 'token must be an Expo push token' })
  token!: string;

  @IsEnum(PushPlatform)
  platform!: PushPlatform;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  appVersion?: string;
}

export class UnregisterPushDeviceDto {
  @IsString()
  @MaxLength(200)
  @Matches(EXPO_PUSH_TOKEN_PATTERN, { message: 'token must be an Expo push token' })
  token!: string;
}
