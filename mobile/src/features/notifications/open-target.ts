import { router, type Href } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import { WEB_BASE_URL } from '../../lib/config';
import { appRouteFor, pushTargetUrl } from './push-target';

/**
 * Opens a notification's link: the app's own screen when there is one
 * (earnings, tokens, scores, ...), otherwise the page in an in-app browser.
 */
export function openNotificationTarget(href: unknown): void {
  const route = appRouteFor(href, WEB_BASE_URL);
  if (route) {
    router.push(route as Href);
    return;
  }
  const url = pushTargetUrl(href, WEB_BASE_URL);
  if (url) void WebBrowser.openBrowserAsync(url);
}
