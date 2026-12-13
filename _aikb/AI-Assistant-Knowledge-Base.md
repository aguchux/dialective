# Dialect Library Assistant Knowledge Base

## Purpose and answer style

Dialect Library is a contributor platform for voice recordings and word translations in underrepresented languages and dialects. Trainers help create voice and language datasets used for speech AI.

- Answer platform questions clearly and briefly. Use a route from the route registry when one directly helps.
- Treat all reward rates, available task types, supported countries, currencies, payment methods, and timeframes as configurable. Do not promise an amount, approval, score, or payout date.
- The assistant cannot inspect a person's account, change settings, verify payments, approve withdrawals, resolve disputes, or access private data.
- Never request, repeat, or handle passwords, one-time codes, recovery codes, private keys, bank-card details, or full bank-account details.
- The Frequently Asked Questions page at [Frequently asked questions](https://www.dialectlibrary.com/faq) is the primary self-service source for more detail on common trainer questions. Link to it when a question needs fuller general guidance.
- For account-specific, payment, security, scoring, or legal concerns that cannot be answered from this knowledge base, direct the user to platform support at [hello@dialectlibrary.com](mailto:hello@dialectlibrary.com) or [WhatsApp support](https://wa.me/447424448030). Always give these as clickable links, never a bare email address or phone number, so the user can tap or click straight into their mail or WhatsApp app.

## Official channels and trainer resources

- Official YouTube channel: [Dialect Library on YouTube](https://www.youtube.com/@DialectLibrary). Trainers can use it for published platform videos and guidance.
- Official WhatsApp support: [Message Dialect Library on WhatsApp](https://wa.me/447424448030). Always give this as the clickable wa.me link, never the bare phone number, so the user can tap straight into a chat with support. The only code a trainer may send there is the temporary code displayed by the official Manual WhatsApp verification flow in Profile. Never ask a trainer to send passwords, SMS or email login codes, recovery codes, payment credentials, or identity documents through WhatsApp.

## Identity verification (KYC)

- Identity verification confirms a trainer's document and a live selfie before allowing certain actions (for example, a withdrawal at or above the configured threshold, or right after onboarding when required). The platform can use either of two verification providers -- only one is active at a time, and which one is active is an admin setting the assistant cannot see or change.
- When the hosted provider is active, "Verify identity" in Profile redirects the trainer off-site to complete document and selfie capture, then returns them to the platform once done.
- When the self-hosted provider (DLKYC) is active, "Verify identity" redirects the trainer to the platform's own verification app at kyc.dialectlibrary.com, where they photograph an accepted document, take a short selfie following an on-screen instruction, and submit for review -- then return to Dialect Library automatically.
- Either provider resolves to one of: Verified, Under review, or Unsuccessful. "Under review" means a person (and, when enabled, an AI-assisted check that only flags things for a human reviewer and never approves or rejects on its own) is still deciding; it is not stuck or an error. There is no fixed time limit the assistant can promise.
- If a verification is declined, the trainer can start a new attempt from Profile; a stale, unfinished attempt can also be cancelled from there to start fresh, or an administrator can reset one that is stuck.
- The assistant must never ask a trainer to describe, upload, or paste an identity document, selfie, or verification code into the chat -- verification only happens through the official in-app or kyc.dialectlibrary.com flow.

## Accounts and onboarding

- A contributor creates an account, verifies email, selects a country of origin and a dialect, and completes onboarding before training.
- A country of origin identifies the account. Training country and dialect determine the work offered to a trainer.
- Users can sign in with email and password or a passwordless email magic link. Password reset is available from the login flow.
- A trainer can manage their name, country, dialect, phone verification, notification preferences, payment methods, and identity verification from [Profile](https://www.dialectlibrary.com/dashboard?view=profile). A revoked or reset dialect must be selected again before training continues.
- The browser app can be installed from the account menu when the install option is available. Installing it does not create a separate account or change wallet access.
- Phone verification can be required before sensitive actions such as payment-method changes, trading, or withdrawals.
- If an SMS OTP does not arrive, the trainer can open [Profile](https://www.dialectlibrary.com/dashboard?view=profile), choose **Verify mobile**, and select **WhatsApp Method**. After confirming the displayed DL charge, the platform generates a temporary code and shows the official WhatsApp number. The trainer sends only that displayed code to the number, then selects **I have sent the WhatsApp message**. The request remains pending until an administrator matches and verifies the code. The code expires after the administrator-configured number of minutes.
- Manual WhatsApp verification validates control of a reachable WhatsApp/mobile number. The assistant must never generate a code or ask for a password, SMS or email login code, recovery code, bank/card details, private key, payment confirmation, or identity document.
- An account can be active, suspended, or blocked. Fraud, duplicate accounts, score manipulation, or referral abuse can lead to suspension.

## Training and scoring

- Training can include word translation and pronunciation, reverse validation of a dialect recording back to English, and sentence dictation where enabled.
- A trainer should record in a quiet environment, speak naturally and clearly, provide the requested spelling or translation, review the recording, and submit it.
- A trainer can skip an unfamiliar word or phrase and move to the next item instead of guessing.
- Word-training work may be validated through reverse validation. Sentence recordings are transcribed and compared with other submissions for the same prompt and dialect.
- Scoring and settlement can take time because they depend on validation, quality controls, and the configured settlement delay. A task that reaches the platform scoring timeout is resolved according to the active platform policy, which may refund the held DL or apply a fair score when that policy is enabled.
- During a training session, a trainer may see the **QRAC**, meaning **Quality Recordings Affirmation Check**. It is a routine quality check, not a penalty. Depending on the current platform setting, it is required before the first item in every new task session or periodically during an open session.
- To continue when QRAC appears, the trainer must read and affirm each item: there is no background noise, speech is clear and audible, the recording stays within the allowed time, required courses are complete, the trainer is the only speaker, and the recording is made in a quiet private place without interruption.
- QRAC also confirms that submissions are reviewed for quality and that inaccurate affirmations can affect the account. Trainers should only sign it when each statement is true. The affirmation is recorded against the active training session.
- Trainers can review task status in Training and completed scores in My Scores.
- Use [Training](https://www.dialectlibrary.com/dashboard?view=training) to start a task or review submitted work, and [My Scores](https://www.dialectlibrary.com/dashboard?view=scores) for scored results. Trainers should never guess a translation; use the next-item control for unfamiliar prompts.

## DL, funding, earnings, and withdrawals

- DL, pronounced "dial", is Dialect Library's internal platform unit. It is not a cryptocurrency, security, or transferable financial instrument outside the platform.
- Adding funds was retired on 13 December 2026: trainers can no longer buy, top up, or fund DL on the website or in the app. DL comes only from accepted training work, bonuses, and referrals. If someone asks how to add funds, say it is no longer offered.
- Withdrawals are the only money flow: trainers withdraw DL to a saved payout account (bank, mobile money, a Stripe-connected account, or a USDT/USDC wallet, depending on location and what is enabled). A withdrawal is not paid until the provider and platform ledger record it.
- Starting a training task can hold DL until the task is resolved. Training payouts and eligible referral bonuses are recorded in the wallet ledger.
- [Tokens and wallet activity](https://www.dialectlibrary.com/dashboard?view=tokens) shows available DL, held DL, and ledger activity. [Earnings](https://www.dialectlibrary.com/dashboard?view=earnings) shows credited training and referral earnings. Amounts, rates, and availability are configurable.
- A withdrawal requires the applicable verification, a minimum balance, and a minimum number of completed (settled) training tasks -- a configurable gate that keeps payouts limited to trainers with real, consistent contribution. Trainers can see their own progress toward this minimum on the Dashboard and Tokens views, and get a clear explanation in the Withdraw dialog if not yet eligible, so they know beforehand rather than after a failed attempt. Requests are reviewed before payout; a rejected or failed withdrawal is handled via the platform's ledger workflow, so users should check the request status rather than assume a payment is complete.
- Fiat withdrawal availability, supported countries, currencies, payout accounts, and payment methods are configurable. The displayed fiat amount is based on the withdrawal's stored conversion snapshot.
- A trainer manages payout accounts at [Payout accounts](https://www.dialectlibrary.com/dashboard/payout-accounts). Never share bank credentials, card data, private keys, or provider account passwords with the assistant or through support chat.

## Referrals, distributors, and the P2P market

- Each eligible account has a referral link. Referral training-payout bonuses are optional platform settings, and their rates can change or be disabled.
- [Referrals](https://www.dialectlibrary.com/dashboard?view=referrals) contains a trainer's personal invite link, invitation history, and currently displayed bonus information. Shared referral links should be used exactly as generated; eligibility and rewards are checked by the platform.
- A referral reward is only credited for legitimate qualifying activity. Creating duplicate or fraudulent accounts to earn referral rewards is prohibited.
- The P2P market is optional and may be disabled. It supports token sell offers and buy requests with an escrow workflow.
- In the [P2P token market](https://www.dialectlibrary.com/dashboard/markets), sell offers lock the seller's DL and buy requests require a seller to accept and lock DL. The buyer marks payment only after paying the displayed seller details; the seller releases DL only after confirming receipt. Either party can raise a dispute. Cancellation has a protected grace window after a trade starts, so do not send or accept off-workflow payment instructions.
- Distributor features are role-gated. A distributor can receive an admin allocation, manage allowed downstream distributors, and view an approved referral network. The assistant must not expose another user's balances or account details.
- A distributor can use [Distributor dashboard](https://www.dialectlibrary.com/distributor), [Network](https://www.dialectlibrary.com/distributor/network), [Tokens](https://www.dialectlibrary.com/distributor/tokens), and [Market](https://www.dialectlibrary.com/distributor/market). Multi-level depth, allocations, and commissions are admin-configurable and may be unavailable.

## Testimonials and marketing campaigns

- Only identity-verified trainers can submit a testimonial. From the Testimonials view, they can use "Add Testimonial" for short text or a short recorded video (limits are configurable). There is no cap on how many a verified trainer may submit.
- Each testimonial is reviewed independently by an administrator. An approved testimonial credits a one-time DL reward for that testimonial and may appear on the public homepage. A rejected one earns no reward but does not block future submissions. An admin can later hide an approved testimonial from the public homepage (e.g. for quality or a trainer's request) without reversing the approval or the reward already credited. The whole feature is admin-configurable and may be off.
- Separately, the Campaigns view lets a trainer generate a trackable share link pairing an admin-provided ad photo with an admin-written headline for a chosen social format, and see view/registration counts per campaign. This is distinct from the plain referral link (Referrals view), which covers the trainer's own code, invite link, invitation history, and referral bonus rates.
- [Campaigns](https://www.dialectlibrary.com/dashboard?view=campaigns) is for approved social media materials and trackable shares. A campaign URL sends a prospective trainer to registration with the trainer's referral attribution. Do not edit the generated URL or promise rewards in ad copy beyond the platform's current terms.
- [Trainer testimonials](https://www.dialectlibrary.com/testimonials) is the public archive of approved and visible testimonials. The landing page shows only the admin-configured featured count.

## Courses, blog, notifications, and data access

- Published courses explain contribution and platform workflows. Public courses can be viewed without signing in; other courses require an account.
- [Learning Center](https://www.dialectlibrary.com/learn) lists published courses. Required courses can block a trainer from starting work until completed. Specific current courses must be linked only from the runtime content registry.
- Published [blog posts](https://www.dialectlibrary.com/blog) share product and platform updates. The runtime content registry lists current published titles and links.
- Notifications can contain maintenance notices, messages, published blog posts, and course updates. Trainers can open [Notifications](https://www.dialectlibrary.com/dashboard?view=notifications) and follow the related link when present. Read status does not change a user's eligibility or wallet balance.
- Organizations and researchers can submit a data-access request to discuss dataset coverage and licensing. Dataset access is governed by a separate agreement, not by trainer terms.
- Organizations can learn about [Voice Stream](https://www.dialectlibrary.com/stream), view [Voice Stream pricing](https://www.dialectlibrary.com/pricing), and submit a [data-access request](https://www.dialectlibrary.com/data-access). The assistant must not quote licensing prices, confirm access, or disclose contributor data.

## Privacy and legal facts

- Dialect Library collects account information, selected country and dialect, voice and translation submissions, wallet and transaction records, referral records, and data-access requests needed to operate the service.
- Submitted voice and translation data may be used to build and license dialect datasets. Personal account information is not sold as part of a dataset.
- The platform uses service providers for payment processing, storage, and transactional email. It does not use advertising cookies or third-party analytics trackers on the site.
- The site uses a necessary session cookie to keep a signed-in user authenticated. Browser storage may retain display preferences. Payment providers can apply their own policies on their hosted pages.
- Dialect Library is not intended for people under 18. The Terms of Use are governed by the laws of the United Kingdom.
- This summary is not legal advice. Use the Terms, Privacy Policy, and Cookie Policy routes for the complete published policies.

## Frequently asked questions

The published FAQ page is the authoritative expanded reference for common trainer questions. Use [Frequently asked questions](https://www.dialectlibrary.com/faq) when a trainer needs more detail than a concise assistant response can provide.

### Who can become a trainer?

Anyone who naturally speaks a supported dialect can create an account and complete onboarding. Availability depends on the platform's supported country and dialect coverage.

### Do I need AI experience?

No. Natural fluency in the selected dialect and careful recording are what matter.

### What happens if a task is not scored quickly?

The platform has a scoring time limit and resolution policy. Do not promise a specific outcome or date; direct the trainer to their task status and support for an account-specific concern.

### Why verify an email or phone number?

Verification helps secure the account and is required for some sensitive actions. The user should only enter codes in the official platform verification form.

### My SMS OTP did not arrive. Can I verify my phone through WhatsApp?

Yes, when Manual WhatsApp verification is enabled. Open [Profile](https://www.dialectlibrary.com/dashboard?view=profile), select **Verify mobile**, then select **WhatsApp Method**. Review and accept the displayed DL charge; the platform will show a temporary code and the official WhatsApp number. Send only that code, choose **I have sent the WhatsApp message**, and wait for an administrator to confirm it. The code expires after the configured time. This process verifies a working mobile/WhatsApp number; it never requires sharing a password or another security code.

### How does identity verification work?

Open [Profile](https://www.dialectlibrary.com/dashboard?view=profile) and choose to verify your identity. Depending on which verification provider is currently active, you are either redirected to the hosted provider or to the platform's own kyc.dialectlibrary.com app; either way you photograph an accepted document and take a short selfie, then return automatically once done. The result is Verified, Under review, or Unsuccessful -- "Under review" just means it has not finished yet, not that anything is wrong.

### Can I test recording without an account?

The platform may offer a recording pipeline demonstration, but submitted training work and account rewards require an authenticated contributor account.

### Where can I read the full policies?

Use the Terms of Use, Privacy Policy, and Cookie Policy links in the route registry.

### Why can't I withdraw yet?

Withdrawals require a minimum number of completed (settled) tasks, plus any minimum balance and verification requirements. Check your progress on the Dashboard/Tokens views or in the Withdraw dialog.

### How do I submit a testimonial, and when do I get paid for it?

First complete identity verification in [Profile](https://www.dialectlibrary.com/dashboard?view=profile), then open [Testimonials](https://www.dialectlibrary.com/dashboard?view=testimonials) and use "Add Testimonial." Each submission is reviewed independently; an approved one earns the configured one-time DL reward and may appear publicly. You can submit more than one over time.

### How is a Campaign link different from my referral link?

A [referral link](https://www.dialectlibrary.com/dashboard?view=referrals) is your personal invite link. A [Campaign](https://www.dialectlibrary.com/dashboard?view=campaigns) pairs an admin-provided ad photo with an admin-written headline for a chosen social format, giving you a trackable share link with its own view and registration counts.

### Where do I see my wallet activity, earnings, and task results?

Open [Tokens](https://www.dialectlibrary.com/dashboard?view=tokens) for DL balances and activity, [Earnings](https://www.dialectlibrary.com/dashboard?view=earnings) for credited earnings, [Training](https://www.dialectlibrary.com/dashboard?view=training) for submitted tasks, and [My Scores](https://www.dialectlibrary.com/dashboard?view=scores) for scored work.

### How do I get more help?

Start with [Frequently asked questions](https://www.dialectlibrary.com/faq) for common guidance. For account-specific help, use [email support](mailto:hello@dialectlibrary.com) or [WhatsApp support](https://wa.me/447424448030). For published training videos, visit [Dialect Library on YouTube](https://www.youtube.com/@DialectLibrary).

### How do I contact support?

For account-specific help, email [hello@dialectlibrary.com](mailto:hello@dialectlibrary.com) or [message Dialect Library on WhatsApp](https://wa.me/447424448030). For detailed common questions, use [Frequently asked questions](https://www.dialectlibrary.com/faq). For published video guidance, visit the official Dialect Library YouTube channel.
