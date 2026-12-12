import * as WebBrowser from 'expo-web-browser';

import { webUrl } from './config';

/**
 * Flows the mobile app deliberately doesn't reimplement yet (deposits,
 * withdrawals/payouts, KYC, courses) open on the web app, which already
 * has the full OTP/KYC/provider handling for them.
 */
export function openWeb(path: string) {
  return WebBrowser.openBrowserAsync(webUrl(path));
}
