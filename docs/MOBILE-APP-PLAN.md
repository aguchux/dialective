# Dialect Library Trainer — Mobile App Plan

Status: **v1 implemented** in `mobile/` (Expo SDK 58, React Native 0.88, Expo Router).
EAS project `@golojan/dialect-library-trainer` exists and the first Android
development build was queued on 2026-12-12. Not yet published to either store —
see "Release" below.

## Goal

Give trainers a native app for the one thing they do most: record words and
sentences in their dialect. The web app (`frontend/`) stays the full surface;
the mobile app covers the trainer's daily loop natively and opens the web app
for everything else.

## Principles

- **No new backend.** Every screen uses existing `api` routes under `/api/v1`.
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

## Not in v1 (candidates for v2, in rough priority order)

1. Push notifications (scores and payouts) through `expo-notifications`. This
   needs a new `api` endpoint to register Expo push tokens and a sender. It is
   a backend change, so it goes in its own PR with a migration.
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
3. Store listings: bundle id / package `com.dialectlibrary.trainer`, a privacy
   policy URL (`https://www.dialectlibrary.com/privacy`), and the microphone
   purpose string already set in `app.json`.
4. `eas build --profile production` and `eas submit` for each store.

No `api` change is needed to ship: native requests carry no `Origin` header,
so `CORS_ALLOWED_ORIGINS` doesn't apply.

## Verification done

- `npx tsc --noEmit` passes, including the generated typed routes.
- `npx expo lint` reports 0 problems.
- `npx expo-doctor` passes all 20 checks.
- `npm test` passes 8 of 8 training-rule unit tests.
- `npx expo export --platform android` bundles successfully.

Not yet verified on a physical device: recording, playback, and the
presigned upload against production Spaces. Do this first with a dev build.
