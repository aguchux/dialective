import { IsIn, IsOptional } from 'class-validator';

export const KYC_SESSION_SOURCES = ['web', 'app'] as const;
export type KycSessionSource = (typeof KYC_SESSION_SOURCES)[number];

/**
 * Which client started the verification. It decides where the capture app's
 * "Return to Dialect Library" button sends the trainer: the web dashboard,
 * or back into the mobile app by deep link. The URL itself is always built
 * server-side (it is signed into the handoff token); a client only picks
 * one of these two values.
 */
export class CreateKycSessionDto {
  @IsOptional()
  @IsIn(KYC_SESSION_SOURCES)
  source?: KycSessionSource;
}
