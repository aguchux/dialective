import type { KycSessionSource } from './dto/create-kyc-session.dto';

const DEFAULT_FRONTEND_URL = 'https://dialectlibrary.com';
const DEFAULT_APP_RETURN_URL = 'dialectlibrary://verify-identity?kyc=complete';

/**
 * Where the KYC capture app returns the trainer when they finish. Web goes
 * to the dashboard's tokens view; the mobile app goes to its own
 * verify-identity screen through the app's URL scheme (mobile/app.json
 * `scheme`). `MOBILE_KYC_RETURN_URL` overrides the app target, e.g. for a
 * build with a different scheme.
 */
export function kycCallbackUrl(
  source: KycSessionSource | undefined,
  env: NodeJS.ProcessEnv = process.env,
): string {
  if (source === 'app') {
    return env.MOBILE_KYC_RETURN_URL || DEFAULT_APP_RETURN_URL;
  }
  const frontend = env.FRONTEND_URL || DEFAULT_FRONTEND_URL;
  return new URL('/dashboard?view=tokens&kyc=complete', frontend).toString();
}
