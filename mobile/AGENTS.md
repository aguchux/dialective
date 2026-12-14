# Dialect Library Trainer (mobile)

The native trainer app for Dialect Library: Expo SDK 58, React Native 0.88,
Expo Router, TanStack Query. Plan, scope and v2 backlog:
`../docs/MOBILE-APP-PLAN.md`. Repo-wide rules: `../AGENTS.md`. Those rules
apply here too.

## Guardrails specific to this app

- **No backend of its own.** Every call goes to `api` under `/api/v1`
  (`src/lib/api.ts`). If a feature needs data no route provides, add an
  `api` endpoint in its own change. Don't work around it in the client.
- **`api` owns identity.** The app stores the token pair `api` issues
  (SecureStore only, never AsyncStorage). It never mints, decodes or trusts a
  JWT for authorization, and never calls `/auth/oauth-callback` or
  `/auth/magic-link/callback`. Those routes are server-to-server.
- **Keep the refresh single-flight.** `refreshSession()` shares one in-flight
  `/auth/refresh` call. `api` revokes the whole token family when a rotated
  refresh token is presented twice, so parallel refreshes sign the user out
  everywhere.
- **Uploads use the server's key.** Ask `POST /words/recordings/upload-url`,
  PUT raw bytes with exactly the signed `Content-Type`, then submit with the
  returned `bucket`/`key`. Never build an object key on the device. Delete
  the local take after a successful submit.
- **Training rules mirror the web.** Time budget, noise thresholds, consent
  text, and the QRAC / required-courses / insufficient-balance /
  `NO_WORDS_AVAILABLE` branches match
  `frontend/components/trainer/WordTrainingDialog.tsx`. Change both together.
  The pure rules live in `src/features/training/training-rules.ts`, with tests.
  Domain Conversation (`conversation.tsx`) and Dialect Validation
  (`validate.tsx`) mirror `DomainConversationDialog.tsx` and
  `DialectValidationDialog.tsx` the same way.
- **No funding in the app; withdrawals are native.** The app has no way to
  buy, top up or fund DL, and no button or link to the web's deposit pages
  (removed 2026-12-13 for App Store / Play payments rules). A low balance
  shows a plain "not enough Dial" message. Don't add a deposit screen, a
  top-up link or an `openWeb()` call to a deposit page. Withdrawals were brought into the app by
  the product owner (2026-12-13): the small Withdraw button on the Home and
  Wallet balance cards opens `withdraw.tsx`, which requests
  `POST /wallet/withdrawals/otp` then `POST /wallet/withdrawals` against a
  saved payout account. The rails are a Nigerian bank account, mobile money
  in every other country, and a USDT/USDC wallet for everyone
  (`src/features/wallet/withdraw-rules.ts`, with tests). Each request is held
  from the balance and paid by the Dialect Library team; it is never a P2P
  sale. The api re-checks every rule (kill switch, minimum, tasks, KYC,
  rail switches). Payout accounts and identity
  verification are native too: adding or deleting a payout account needs the same 6-digit
  code the web asks for, bound to exactly the fields being saved
  (`src/features/payouts/payout-rules.ts`, with tests; the OTP DTO rejects
  any other field). KYC is DLKYC only: `POST /kyc/session` with
  `source: 'app'` (api pins the self-hosted provider and signs the
  `dialectlibrary://verify-identity` return link); the result is polled from
  `GET /kyc/status`. Don't add a
  withdrawal path other than `withdraw.tsx`, without a
  dedicated review of the OTP, KYC and ledger flows.
- **No markets or P2P.** The P2P market and trades are web-only. Don't add a
  screen, ring action or link for them. The one integration the app touches
  is WhatsApp peer phone verification (requester side only), the same check
  the web profile offers.
- **Navigation is the centre launcher** (`src/components/launcher.tsx`, the
  same design as CrowdCTV's `RingLauncher`), not a tab bar. A new feature
  gets a ring item in `src/app/(tabs)/_layout.tsx`. Main screens start with
  `AppHeader` (bell with unread badge, then the avatar) and pad their bottom
  by `useLauncherClearance()` so the last row clears the button.
- **No `Alert.alert`.** Every confirmation, choice and code prompt is a
  pull-up sheet from `useFeedback()` (`src/components/feedback.tsx`, built on
  `src/components/Sheet.tsx`): `confirm` (runs `onConfirm` inside the sheet,
  errors shown inline), `choose`, and `otp`. Every outcome gets a toast
  (`success`, `error`, `info`) with haptics and a screen-reader announcement.
- **Sensitive mutations approve with an emailed code in a sheet.**
  `feedback.otp({ request, verify, confirmFirst })` sends the code (email is
  always one of the channels), then shows a 6-box code sheet with resend and
  expiry. Used for payout account add/delete/set-default, account close and
  phone verification. Set-default is
  `POST /payout-accounts/:id/default/otp` then `POST /payout-accounts/:id/default`,
  the same as the web (the old unguarded `PATCH` is gone).
- **Session safety.** Sign-out sends this device's push token with
  `/auth/logout` so the server drops it even if the app could not; a refresh
  that started before a sign-out or sign-in is discarded (`sessionEpoch` in
  `lib/api.ts`); a refresh that fails for a temporary reason throws
  `SessionUnavailableError` instead of signing the user out; release builds
  refuse a non-https api or web base URL; notification links open only on the
  allowed hosts (`push-target.ts`); avatar uploads are private until
  `PUT /auth/me/avatar` validates and publishes them.
- **Back navigation.** Sub-screens use `SubHeader` (or `BackButton`/`goBack()`,
  which fall back to home when there is no history). Task screens (`train`,
  `conversation`, `validate`) are full-screen modals with gestures off and
  route Android's hardware back through their own `close()` via
  `useLeaveGuard`, so a half-done take asks before it is thrown away.
- **Lists that can be searched can be downloaded.** Ledgers, recordings,
  scores and the inbox have a download button (`DownloadButton`) that walks
  every page (capped at 2000 rows), writes a CSV (`src/lib/csv.ts`, with a
  formula-injection guard) and opens the share sheet.
- **Welcome slides** (`src/app/welcome.tsx`) show once per install
  (`dl.welcomeSeen.v1` in SecureStore, `src/lib/prefs.ts`). The Lottie files
  in `assets/lottie/` are original and generated by
  `scripts/make-lottie.py`; regenerate rather than hand-edit them.
- **Install tracking.** `useInstallTracking` reports a per-install UUID
  (`dl.installationId`), platform, app/build/OS version and device model to
  `PUT /app-installations` on sign-in and on foreground at most every 6 hours.
  Admins see it at `/admin/app-installs` (People → App Installs).
- **Public-read uploads send `x-amz-acl: public-read`.** The profile-photo
  URL is signed with that ACL; without the header Spaces stores the object
  private and the avatar 403s (`src/features/profile/avatar.ts`).
- **Display terminology:** "Dial" in prose, "DL" as the unit (`formatDl`).
- **Not part of the root npm workspaces.** This is a standalone project with
  its own lockfile. `.npmrc` sets `legacy-peer-deps`, because expo-router's
  web-only deps pin `react-dom` one patch ahead of `react`.

## Layout

```
src/app/            Expo Router routes only
  _layout.tsx       providers + Stack.Protected guards (signed out / onboarding / app)
  (auth)/           login, register, verify-otp, forgot-password
  onboarding.tsx    country / dialect / subdialect
  (tabs)/           Home (metrics), Trainings (metrics + recent), Recordings
                    (words and conversations), Earnings, Wallet, Profile;
                    _layout.tsx swaps the tab bar for the centre launcher
  start-training.tsx  task picker (words/sentences, conversation, validation)
  transactions.tsx, earnings-history.tsx  full ledgers (search, CSV, infinite)
  train.tsx         full-screen word/sentence training loop
  conversation.tsx  full-screen Domain Conversation loop
  validate.tsx      full-screen Dialect Validation loop
  withdraw.tsx      withdraw to a saved bank (NG), mobile money or stablecoin account (OTP)
  scores.tsx, tokens.tsx, payout-accounts.tsx, payout-account-add.tsx,
  verify-identity.tsx, dialect.tsx, notification-settings.tsx,
  notifications.tsx, profile-edit.tsx, phone.tsx, security.tsx, delete-account.tsx
  licence.tsx       Voice licence (VDCL): coverage, certificate share/download, versions
  licence-update.tsx, licence-sign.tsx  new version: choose uses, review, sign (email OTP)
src/auth/           AuthProvider (session restore, login/OTP, sign out)
src/lib/            api client, token store, errors, types, queries, format, links
src/features/training/  recorder hook, upload, QRAC sheet, shared task UI, pure rules + tests
src/features/recordings/  shared recording list with playback (Recordings, Scores)
src/features/licence/  VDCL rules + tests (consent wording mirrors the web), nudge card, certificate sharing
src/features/wallet/    ledger list ("smart table"), ledger labels and filter chips, withdraw rules + tests, Withdraw chip
src/features/payouts/   payout-account rules + tests, brand logos (BrandIcon; brands.ts mirrors the web's PaymentBrandIcon)
src/features/phone/     WhatsApp peer verification
src/features/profile/   avatar pick + upload
src/features/notifications/  push registration, link target
src/components/     UI primitives, launcher, AppHeader/Avatar, SubHeader, BarChart, LedgerRow,
                    Metric cards, SearchBar/Chips/SectionTitle
```

## Checks before finishing

```bash
npm run typecheck   # tsc --noEmit (typed routes appear after one `npx expo start`)
npm run lint        # expo lint
npm test            # node:test unit tests (src/**/*.test.ts)
npx expo-doctor
```

Point a dev build at a local api with `EXPO_PUBLIC_API_BASE_URL` in
`.env.local` (gitignored). It defaults to `https://api.dialectlibrary.com`.

## EAS builds

The EAS project is `@golojan/dialect-library-trainer` (owner `golojan`,
project id in `app.json`). Profiles live in `eas.json`: `development` (dev
client, internal APK / device build), `development-simulator`, `preview`
(internal APK) and `production`. Android signing keys are stored by EAS.

Always build with `EAS_NO_VCS=1` and an **absolute** `EAS_PROJECT_ROOT`
pointing at this folder. Without them EAS archives the whole monorepo from
the git root, which uploads every service, and on Windows fails on the
repo's `.agents/skills` symlinks (EPERM). In no-VCS mode it uploads only
`mobile/`, minus what `.easignore` excludes. EAS reads `.easignore` instead
of `.gitignore`, so it repeats `.gitignore` in full (every credential file
included) and adds what is committed but never built: `store-listing/`,
`scripts/`, `.claude/`, this file, the ESLint config and the tests. Anything
added to `.gitignore` must be added there too.

Versions: the store-facing version (`expo.version` in `app.json`) is bumped
with `npm run version:patch` (or `version:minor`, `version:major`,
`version:set -- x.y.z`; add `--dry-run` to preview), which keeps
`package.json` and `package-lock.json` in step. Bump it before each store
release; the App Store refuses a build whose version was already released.
Build numbers (Android `versionCode`, iOS `buildNumber`) are not in the repo:
`appVersionSource` is `remote`, and the `production` profile auto-increments
them on EAS.

Store listing images (both stores) and the listing copy live in
`store-listing/` (`LISTING.md`, drawn by `node store-listing/render.mjs
--target=all`). Keep the screenshots to features switched on in production.

```bash
EAS_NO_VCS=1 EAS_PROJECT_ROOT="$(pwd -W 2>/dev/null || pwd)" \
  npx eas-cli@latest build --profile development --platform android
```

iOS device builds need the Apple Developer account and an interactive
`eas build --platform ios` run once to set up certificates and register
test devices (`eas device:create`).

## App identity

Android `com.golojan.dialectlibrary.android`, iOS `com.golojan.dialectlibrary`
(matching the Firebase project `dialect-library`). These are permanent once
a build is published; never change them.

## Production credentials

All of these are gitignored (see `.gitignore`) and so are also excluded from
the EAS upload. Keep them in this folder locally or in a password manager;
never commit them or paste their contents anywhere.

| File                                    | What it is                                      | Where it is used                                                                                                            |
| --------------------------------------- | ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `google-services.json`                  | Firebase Android client config                  | EAS file env var `GOOGLE_SERVICES_JSON` (all environments); `app.config.ts` falls back to the local file for prebuilds      |
| `GoogleService-Info.plist`              | Firebase iOS client config                      | Not used: iOS push goes through APNs via Expo, not the Firebase SDK                                                         |
| `dialectlibrary-firebase-adminsdk.json` | Firebase service account (FCM sender)           | Upload once to EAS as the **FCM V1** key (`eas credentials` → Android → production → Push Notifications). Not used by `api` |
| `google-service-account.json`           | Play Console service account (`play-publisher`) | `eas submit` Android (`submit.production.android.serviceAccountKeyPath`)                                                    |
| `AuthKey_XNG6D2JGDQ.p8`                 | App Store Connect API key                       | `eas submit` iOS; kept outside the repo at `C:/Users/aguch/dialectlibrary/`, the path `eas.json` gives with the app and issuer ids |

## Push notifications

`src/features/notifications/push.ts` registers the device's Expo push token
with `PUT /notifications/push-devices` once the trainer is signed in and
onboarded, and removes it (`POST /notifications/push-devices/remove`) on
sign-out, before `/auth/logout`. `api` sends through Expo's push service
whenever it publishes a `SystemUpdate` (blog, course, admin update), to the
same audience and opt-outs as the in-app inbox. Tapping a notification opens
its `href` on the web (https or a site path only, see `push-target.ts`).
Expo relays to FCM with the FCM V1 key and to APNs with the push key, both
stored in EAS credentials, so neither the app nor `api` holds them.

---

This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md
