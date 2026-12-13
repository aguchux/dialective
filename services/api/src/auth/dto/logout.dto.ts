import { IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { EXPO_PUSH_TOKEN_PATTERN } from '../../notifications/dto/register-push-device.dto';

export class LogoutDto {
  @IsString()
  refreshToken!: string;

  /**
   * The mobile app's Expo push token, so signing out also stops this
   * device's notifications even when the app could not unregister it
   * itself (offline, or registration was still in flight).
   */
  @IsOptional()
  @IsString()
  @MaxLength(200)
  @Matches(EXPO_PUSH_TOKEN_PATTERN, { message: 'pushToken must be an Expo push token' })
  pushToken?: string;
}
