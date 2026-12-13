import * as WebBrowser from 'expo-web-browser';

import { webUrl } from './config';

/**
 * Opens a page of the web app (courses, help, legal pages, payout setup).
 * Never point this at a deposit or top-up page: the app must not sell DL
 * or steer users to buy it (App Store / Play payments rules).
 */
export function openWeb(path: string) {
  return WebBrowser.openBrowserAsync(webUrl(path));
}
