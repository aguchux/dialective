# Dialect Library on Google Play and the App Store: the store listing

Everything for Play Console > Grow users > Store presence > Main store listing, and for App Store Connect > the app
> the version. The images are in `out/`, made by `node store-listing/render.mjs` (from `mobile/`; `--target=ios`
for the App Store set, `--target=all` for both). Run it again after changing a screen or a headline.

Keep every word true to what production offers on the day you publish. Two features are built but switched off in
production today, so the listing and the screenshots leave them out:

- **Dialect validation** (`dialectValidationTaskEnabled` in `GET /api/v1/settings/public`)
- **Stablecoin (USDT/USDC) withdrawals** (`isCryptoWithdrawalsEnabled`)

When either is switched on, use the lines marked *(only once validation is on)* or *(only once stablecoin is on)*.
Domain conversations (`domainConversationTaskEnabled`) and withdrawals (`withdrawalsEnabled`) are on. Never promise
an amount, a rate or a payout time: earnings depend on scores, and the stake and minimum withdrawal are admin
settings that change.

## App name (30 characters)

Use: **Dialect Library: Voice Trainer** (30)

Alternatives:
- Dialect Library (15)
- Dialect Library: Speak & Earn (29)

## Short description (Play, 80 characters)

Use: **Record words and sentences in your dialect and earn Dial when they're scored.** (77)

Alternatives:
- Speak the language you grew up with. Record, get scored and earn Dial. (70)
- Train voice AI in your own dialect: record words, get scored, earn Dial. (72)

## Subtitle (App Store, 30 characters)

Use: **Earn by speaking your dialect** (29)

## Promotional text (App Store, 170 characters)

```
Record words, sentences and everyday conversations in the language you grew up with. Every scored recording earns Dial you can withdraw.
```
(136)

## Keywords (App Store, 100 characters, comma-separated, no spaces)

```
dialect,language,voice,record,speak,earn,igbo,yoruba,hausa,african,languages,speech,ai,trainer
```
(94) Only name a language while it's on the dialect list in production.

## Full description (up to 4,000 characters; the same text works for both stores)

```
Dialect Library pays you to speak the language you grew up with. Record words, sentences and everyday conversations in your own dialect, and help build voice technology that understands how people really speak.

RECORD IN YOUR OWN DIALECT
• See a word or sentence in English and say it in your dialect, from your own fluency
• Hold the microphone, speak and let go: a live noise check shows whether the room is quiet enough
• Play your take back, record it again or submit it
• Domain conversations: answer an everyday scenario out loud in a longer, natural reply (15 to 60 seconds)

GET SCORED, GET PAID
• Every recording is checked and scored
• Each task stakes a little Dial, and you're paid in Dial once your recording is scored
• Follow every recording from "In review" to "Scored", and play any of them back
• See what you've earned today, this week, this month and since you joined

INVITE FRIENDS
• Share your invite link and earn a referral bonus when the people you invite train

WITHDRAW WHAT YOU EARN
• Withdraw to your Nigerian bank account, or to mobile money in other countries
• Every withdrawal is confirmed with a 6-digit code sent to your email and paid by the Dialect Library team
• Verify your identity in the app before you withdraw

YOUR VOICE, ON YOUR TERMS
• Sign the Voice Dataset Contributor Licence in the app and choose what it covers
• Share your certificate or a verification link, and download the licence as a PDF

EVERYTHING IN ONE PLACE
• Tap the launcher for training, recordings, scores, earnings, your wallet and your profile
• Search and download your recordings, earnings and activity
• Get notified about new courses, updates and your account
• Verify your phone by SMS or WhatsApp, add a profile photo and set your training dialect

SAFE BY DESIGN
• Sensitive changes such as payout accounts, withdrawals and closing your account need a code sent to your email
• Your sign-in is kept in your phone's secure storage
• Close your account at any time in the app

Dial is Dialect Library's in-app credit. Available dialects, tasks and payout methods vary by country. Topping up your Dial balance is done on the Dialect Library website.

Dialect Library is a subsidiary of De-Golojan Technologies Ltd (RC 1606658).
Help: https://www.dialectlibrary.com/faq · Privacy: https://www.dialectlibrary.com/privacy · Terms: https://www.dialectlibrary.com/terms
```

*(only once validation is on)* add to RECORD IN YOUR OWN DIALECT:

```
• Dialect validation: listen to other trainers and confirm the word they said, with no stake
```

*(only once stablecoin is on)* replace the first WITHDRAW WHAT YOU EARN line with:

```
• Withdraw to your Nigerian bank account, to mobile money in other countries, or as USDT or USDC to your own wallet
```

## Release notes (Play 500 characters; App Store "What's New")

```
<en-GB>
First release of the Dialect Library app.

• Record words, sentences and everyday conversations in your dialect
• Live noise check while you record
• Follow every recording, its status and its score
• Track your earnings and referral bonuses
• Withdraw to your bank or mobile money, confirmed with an emailed code
• Sign your Voice Dataset Contributor Licence and share the certificate
</en-GB>
```

## Images: Google Play

| Play field | File | Size |
|---|---|---|
| App icon | `out/icon-512.png` | 512 × 512 |
| Feature graphic (pick one) | `out/feature-graphic/feature-graphic-1.png` (dark, the dashboard), `-2` (light, what you do), `-3` (purple, the microphone) | 1024 × 500 |
| Phone screenshots (2 to 8) | `out/phone/01-home.png` to `08-ring.png`, in that order | 1080 × 1920 |
| 7-inch tablet screenshots | `out/tablet-7in/01-…08` | 1920 × 1080 |
| 10-inch tablet screenshots | `out/tablet-10in/01-…08` | 2560 × 1440 |
| Chromebook screenshots | `out/chromebook/01-…08` | 3840 × 2160 |
| Foldable screenshots (3 to 8) | `out/foldable/01-…08`: unfolded 1:1 (`01`, `04`, `07`), unfolded 4:3 (`02`, `05`, `08`), outer screen 10:16 (`03`, `06`) | 2160 × 2160, 2160 × 1620, 1200 × 1920 |
| Android XR screenshots (4 to 8) | `out/xr/01-…08`: the app as a floating panel in a room | 3840 × 2160 (16:9) |
| Video | none: Play takes only a YouTube link | |

The app is portrait and phone-first. Upload the tablet, Chromebook, foldable and XR sets only if the app is offered on
those devices in Play Console.

## Images: App Store

Screenshots for App Store Connect > the app > iOS App > the version > Previews and Screenshots. The same eight
screens in the same order, in an iPhone frame (Dynamic Island, home indicator), PNG, RGB with no alpha channel.

| App Store Connect slot | Folder | Size (portrait) |
|---|---|---|
| iPhone 6.9" display (required; App Store Connect scales it down for smaller iPhones) | `out/ios/iphone-6.9in/` | 1320 × 2868 |
| iPhone 6.5" display (optional, covers the older slot) | `out/ios/iphone-6.5in/` | 1284 × 2778 |

No iPad screenshots: the app is iPhone only (`ios.supportsTablet` is `false` in `app.json`). If tablets are switched on
later, add a 13" iPad size (2064 × 2752) to `iosSizes` in `render.mjs`.

## Screenshot order and captions (both stores)

| # | File | Headline | Line beneath | Screen |
|---|---|---|---|---|
| 1 | `01-home.png` | Earn by speaking your dialect | Record the language you grew up with and earn Dial for it | Dashboard: Dial balance, Start training, metrics, earnings this week |
| 2 | `02-train.png` | Hold, speak, submit | A live noise check shows when the room is quiet enough | Word training, mid-recording |
| 3 | `03-start.png` | Pick a task and start in seconds | Words, sentences and everyday conversations | Start training: Words & sentences, Domain conversation |
| 4 | `04-recordings.png` | Hear every recording and its score | Follow each take from review to scored | Recordings with playback, status and score |
| 5 | `05-earnings.png` | Watch your earnings grow | Training and referral earnings, week by week | Earnings: metrics, week chart, recent earnings |
| 6 | `06-withdraw.png` | Withdraw what you earn | To your bank in Nigeria or mobile money elsewhere, paid by our team | Withdraw to a saved Nigerian bank account |
| 7 | `07-licence.png` | Your voice, licensed on your terms | Sign your contributor licence and share the certificate | Voice licence: in force, certificate, share and download |
| 8 | `08-ring.png` | Everything one tap away | Tap the launcher for every part of the app | The launcher ring open over the dashboard |

The screens are drawn from the app's real screens (`src/app`) with made-up data (Amara, 1,284.50 DL, licence
`VDCL-NG-4F2A91C7`): no real trainer, balance or recording, and no other company's logo. Payout rails use generic
icons. Swap them for real captures from a test account whenever you like.

## Store settings

- **Category:** Productivity (Education is the alternative). Avoid Finance, which brings extra financial-services
  declarations; Play may still ask for the financial features declaration because the app has withdrawals.
- **Contact email:** hello@dialectlibrary.com · **Website:** https://www.dialectlibrary.com
- **Support URL (App Store):** https://www.dialectlibrary.com/faq (or `/contact-us`)
- **Privacy policy:** https://www.dialectlibrary.com/privacy
- **Account deletion URL (Play, required):** none exists yet. Play needs a public web page where someone can ask for
  their account and data to be deleted without the app, and both stores need in-app deletion. Today the app's
  "Close account" only deactivates the account (`/auth/me/close`), so this has to be settled before submitting.
- **Sign-in for review:** give both stores a test trainer account (email and password) that has finished onboarding,
  with phone verification done, so reviewers can reach training without an SMS code.
- **Microphone:** the app records audio only while the record button is held; say so in App Review notes and the
  Play data safety form.
- **Data safety / App Privacy (collected, linked to the user):** name, email, phone number, voice recordings (audio),
  profile photo, country and dialect, identity verification data (when the trainer verifies), payout account details,
  device and app version (install tracking), push token. Not sold; not used for ads tracking in the app.
- **Content rating:** answer the questionnaire honestly. The app has no user-to-user chat or user-generated content
  shown to others; it involves earning in-app credit that can be withdrawn.
- **Countries:** only where training and payouts are offered.
