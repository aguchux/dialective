// Hosts a notification may open, the same closed set the DYK notices and
// the support assistant allow: our own sites, WhatsApp support and YouTube.
const ALLOWED_HOSTS =
  /^(?:[a-z0-9-]+\.)*dialectlibrary\.com$|^wa\.me$|^(?:www\.)?youtube\.com$|^youtu\.be$/;

/**
 * Turns a push notification's `href` (copied from SystemUpdate.href: an app
 * path like `/learn/slug`, or an https URL an admin typed) into the URL to
 * open on tap. Only site paths and https URLs on an allowed host are opened;
 * anything else is ignored, so a malformed or hostile payload can neither
 * open an arbitrary scheme nor send a trainer to a look-alike site.
 */
export function pushTargetUrl(href: unknown, webBaseUrl: string): string | null {
  if (typeof href !== 'string') return null;
  const value = href.trim();
  if (!value) return null;
  if (value.startsWith('/') && !value.startsWith('//')) return `${webBaseUrl}${value}`;
  const match = /^https:\/\/([^\s/?#:@]+)(?:[/?#]|$)/i.exec(value);
  if (match && ALLOWED_HOSTS.test(match[1]!.toLowerCase())) return value;
  return null;
}

/** Web dashboard views (`/dashboard?view=...`) the app has its own screen for. */
const VIEW_ROUTES: Record<string, string> = {
  home: '/',
  training: '/training',
  scores: '/scores',
  earnings: '/earnings',
  'tokens-earned': '/earnings',
  tokens: '/tokens',
  'other-credits': '/tokens',
  notifications: '/notifications',
  profile: '/profile',
  security: '/security',
};

/** Other web paths with an in-app screen. */
const PATH_ROUTES: Record<string, string> = {
  '/dashboard': '/',
  '/dashboard/payout-accounts': '/payout-accounts',
  '/wallet': '/wallet',
};

/**
 * The in-app route for a notification's `href` when the app has that
 * screen (e.g. `/dashboard?view=earnings` -> `/earnings`), so a tap stays
 * in the app; null means open it on the web instead. Only site paths and
 * links to the app's own site are mapped.
 */
export function appRouteFor(href: unknown, webBaseUrl: string): string | null {
  if (typeof href !== 'string') return null;
  let value = href.trim();
  if (!value) return null;
  if (/^https:\/\//i.test(value)) {
    const base = webBaseUrl.replace(/\/+$/, '');
    const host = (url: string) =>
      url
        .replace(/^https:\/\/(www\.)?/i, '')
        .split('/')[0]
        ?.toLowerCase();
    if (host(value) !== host(base)) return null;
    value = value.replace(/^https:\/\/[^/]+/i, '') || '/';
  }
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const [path = '/', query = ''] = value.split('?');
  const cleanPath = path.replace(/\/+$/, '') || '/';
  // Parsed by hand: React Native's URLSearchParams has gaps on some versions.
  const view = query
    .split('&')
    .map((pair) => pair.split('='))
    .find(([key]) => key === 'view')?.[1];
  if (cleanPath === '/dashboard' && view) return VIEW_ROUTES[view] ?? null;
  return PATH_ROUTES[cleanPath] ?? null;
}
