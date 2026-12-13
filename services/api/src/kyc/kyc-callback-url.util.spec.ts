import { kycCallbackUrl } from './kyc-callback-url.util';

describe('kycCallbackUrl', () => {
  it('returns the web dashboard by default', () => {
    expect(kycCallbackUrl(undefined, { FRONTEND_URL: 'https://www.dialectlibrary.com' })).toBe(
      'https://www.dialectlibrary.com/dashboard?view=tokens&kyc=complete',
    );
    expect(kycCallbackUrl('web', {})).toBe(
      'https://dialectlibrary.com/dashboard?view=tokens&kyc=complete',
    );
  });

  it('returns the app deep link for source=app', () => {
    expect(kycCallbackUrl('app', {})).toBe('dialectlibrary://verify-identity?kyc=complete');
  });

  it('lets MOBILE_KYC_RETURN_URL override the app target', () => {
    expect(kycCallbackUrl('app', { MOBILE_KYC_RETURN_URL: 'dlstaging://verify-identity' })).toBe(
      'dlstaging://verify-identity',
    );
  });
});
