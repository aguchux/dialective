# Dialect Library Trainer — Mobile App Plan

Status: **v1 implemented** in `mobile/` (Expo SDK 58, React Native 0.88, Expo Router).
EAS project `@golojan/dialect-library-trainer` exists; the first Android
development build succeeded on 2026-12-12. Push notifications were added the
same day (the one `api` change the app needs). Not yet published to either
store — see "Release" below.

## Goal

Give trainers a native app for the one thing they do most: record words and
sentences in their dialect. The web app (`frontend/`) stays the full surface;
the mobile app covers the trainer's daily loop natively and opens the web app
for everything else.

## Principles

- **No new backend.** Every screen uses `api` routes under `/api/v1`; the only
  routes added for the app are the push-device ones (see "Push notifications").
  The app is a client like `frontend/`, so it inherits the same rules: `api`
  owns identity, the app never touches Postgres, and audio goes straight to
  Spaces via a presigned PUT whose key the server generates.
- **Same rules as the web.** The training flow mirrors
  `frontend/components/trainer/WordTrainingDialog.tsx`: the same consent text,
  the same per-word time budget, the same noise thresholds, the same QRAC /
  required-course / insufficient-balance / empty-pool branches.
- **Money stays on the web for v1.** Deposits, withdrawals, payout accounts,
  P2P and KYC already carry OTP, KYC gating and provider redirects on the web.
  Re-implementing fund-moving flows in a second client is a live-system risk
  with no trainer-facing upside in v1, so the wallet tab is read-only and
  links out.

## v1 scope (built)

| Area               | Screens / behaviour                                                                                                                                                                                                                  | API used                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth               | Email + password login, 2FA code step, register + email code, resend code, forgot password (request), sign out                                                                                                                       | `POST /auth/login`, `/auth/register`, `/auth/otp/verify`, `/auth/otp/resend`, `/auth/password-reset/request`, `/auth/logout`, `/auth/refresh`                                          |
| Session            | Tokens in SecureStore (Keychain / Keystore); silent refresh on 401; a single shared refresh call (see below); the "offline" screen keeps a valid session instead of signing out                                                      | `GET /auth/me`                                                                                                                                                                         |
| Onboarding         | Name (if missing), gender (if missing), origin country, training country, dialect, subdialect                                                                                                                                        | `GET /geo/countries`, `/geo/countries/:id/dialects`, `/geo/dialects/:id/variants`, `PATCH /auth/me`                                                                                    |
| Home               | Balance (DL + local currency), recordings / awaiting-score / earned stats, start training, audit-hold notice                                                                                                                         | `GET /wallet/dashboard`, `GET /auth/me`                                                                                                                                                |
| Training           | Consent → session → assignment loop for both directions (English→dialect, dialect→English with source playback); typed response for word items; record with a timed auto-stop and live noise ring; playback; re-record; submit; skip | `POST /words/sessions`, `GET /words/sessions/:id/next`, `POST /words/sessions/:id/qrac`, `POST /words/recordings/upload-url`, `POST /words/recordings`, `POST /words/sessions/:id/end` |
| Recordings         | Paginated list with status, score, payout and rejection reason; pull to refresh                                                                                                                                                      | `GET /words/mine`                                                                                                                                                                      |
| Wallet (read-only) | Balance breakdown and recent activity; links to the web wallet and payout accounts                                                                                                                                                   | `GET /wallet/dashboard`                                                                                                                                                                |
| Push               | Permission prompt after onboarding; device token registered per signed-in trainer, removed on sign-out; tapping opens the update's link                                                                                              | `PUT /notifications/push-devices`, `POST /notifications/push-devices/remove`                                                                                                           |
| Profile            | Identity / dialect / KYC badges, referral code + share sheet, links to web account management, Learning Center and FAQ                                                                                                               | —                                                                                                                                                                                      |

### Design decisions worth knowing

- **Single-flight refresh.** `api` rotates refresh tokens on every use and
  revokes the whole token family if a rotated token is presented again. Two
  requests that 401 at the same time must share one `/auth/refresh` call, or
  the second one looks like replay and signs the user out on every device.
  See `mobile/src/lib/api.ts`.
- **Audio format.** `expo-audio` records mono AAC (`.m4a`, 96 kbps). It uploads
  as `audio/mp4`, which is already on the upload allowlist because iOS Safari
  sends the same type. The PUT sends raw bytes with an explicit `Content-Type`,
  so nothing can replace the type the URL was signed for.
- **Noise rating.** `expo-audio` metering is dBFS on both platforms (iOS
  `averagePower`, Android `20·log10(maxAmplitude/32767)`). The app converts it
  to linear amplitude and applies the web dialog's thresholds (≥0.22 noisy,
  ≥0.09 fair). Unit-tested in `training-rules.test.ts`.
- **Double-tap guard.** A ref blocks a second submit in the same tick, for the
  same reason as on the web: a second `upload-url` call would overwrite the
  assignment's key, and the first submit would then fail with a 403.
- **Local audio is scratch.** The take file is deleted after a successful
  submit. Object storage is the source of truth.

### Push notifications

- **What is pushed:** every `SystemUpdate` `api` publishes (blog posts,
  courses, admin updates), to the same users and with the same opt-outs as
  the in-app inbox (`NotificationsService.publishUpdate` → `PushService`).
- **How:** `api` POSTs to Expo's push service in batches of 100. Expo relays
  to FCM and APNs with credentials stored in EAS, so `api` holds no Firebase
  or Apple key. Tokens Expo reports as `DeviceNotRegistered` are deleted.
- **Best effort:** sending runs after the inbox rows are committed and is
  not awaited, so a slow or failing Expo call never blocks publishing. A pod
  restart mid-send drops the rest of that push (the inbox entry stays).
- **Schema:** `PushDevice` (`push_devices`), migration
  `20261212180000_push_devices` (additive: one enum, one table).
- **Not yet:** pushes for per-trainer events (recording scored, payout
  sent). Those are written by the Python workers and settlement job, so they
  need a queue-driven sender rather than a call from `api`. Expo receipts
  (delivery confirmation) are not polled.

## Not in v1 (candidates for v2, in rough priority order)

1. Per-trainer pushes (score ready, payout sent) — see above.
2. Spelling suggestions in the typed-response field (`GET /words/spelling-suggestions`).
3. Dialect keyboard layouts (`dialectKeyboardLayout`).
4. Domain-conversation and dialect-validation tasks.
5. Native KYC hand-off (Didit hosted flow via `WebBrowser.openAuthSessionAsync`).
6. Google sign-in. This needs an `api`-side native-token exchange, because
   `/auth/oauth-callback` is server-to-server only and must never be called
   from a client.
7. Offline queueing of recorded takes. Assignments are server-owned and
   upload URLs expire after 15 minutes, so this needs design work. Retrying
   the upload alone would not be enough.
8. Native wallet actions. Only after a dedicated review of the OTP, KYC and
   ledger flows.

## Release

1. ~~`eas init`~~ done: project `@golojan/dialect-library-trainer`, id in
   `app.json`, profiles in `eas.json`.
2. Dev build: `EAS_NO_VCS=1 EAS_PROJECT_ROOT=<absolute mobile path> npx
eas-cli@latest build --profile development` (see `mobile/AGENTS.md` for why
   both variables are needed).
   The app uses native modules (audio, secure store), so Expo Go is fine for a
   quick look but a dev build is the real test.
3. Push credentials in EAS (one-time, interactive `eas credentials`): upload
   the Firebase service account as the Android FCM V1 key, and let EAS create
   an APNs push key on the first iOS build.
4. Store listings: Android `com.golojan.dialectlibrary.android`, iOS
   `com.golojan.dialectlibrary`, a privacy policy URL
   (`https://www.dialectlibrary.com/privacy`), and the microphone purpose
   string already set in `app.json`. Google Play requires the very first
   AAB to be uploaded by hand in Play Console; `eas submit` works after that.
5. `eas build --profile production` and `eas submit --profile production` for
   each store (credentials: see `mobile/AGENTS.md` "Production credentials").

Native requests carry no `Origin` header, so `CORS_ALLOWED_ORIGINS` doesn't
apply.

## Verification done

- `npx tsc --noEmit` passes, including the generated typed routes.
- `npx expo lint` reports 0 problems.
- `npx expo-doctor` passes all 20 checks.
- `npm test` passes 11 of 11 unit tests (training rules, push link target).
- `api`: `jest src/notifications` passes 20 of 20 (push batching, cursor
  paging, pruning, never-throws, publish fan-out).
- `npx expo export --platform android` bundles successfully.

Not yet verified on a physical device: recording, playback, and the
presigned upload against production Spaces. Do this first with a dev build.
