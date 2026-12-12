import { IsIn, IsString, MaxLength } from 'class-validator';
import { AVATAR_CONTENT_TYPES, type AvatarContentType } from '../avatar';

export class CreateAvatarUploadUrlDto {
  @IsIn(Object.keys(AVATAR_CONTENT_TYPES))
  contentType!: AvatarContentType;
}

export class SetAvatarDto {
  /** The key POST /auth/me/avatar/upload-url returned; checked against the caller's prefix. */
  @IsString()
  @MaxLength(200)
  key!: string;
}
