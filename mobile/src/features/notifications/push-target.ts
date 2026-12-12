/**
 * Turns a push notification's `href` (copied from SystemUpdate.href: an app
 * path like `/learn/slug`, or an http(s) URL an admin typed) into the URL to
 * open on tap. Only https URLs and site paths are opened; anything else is
 * ignored so a malformed payload can't open an arbitrary scheme.
 */
export function pushTargetUrl(href: unknown, webBaseUrl: string): string | null {
  if (typeof href !== 'string') return null;
  const value = href.trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return `${webBaseUrl}${value}`;
  if (/^https:\/\/[^\s/]+/i.test(value)) return value;
  return null;
}
