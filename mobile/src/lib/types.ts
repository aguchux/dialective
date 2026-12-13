// Mirrors of api response shapes the trainer app consumes. Source of truth:
// services/api/src/auth/auth.service.ts (PublicUser/AuthResult/PendingOtp),
// services/api/src/words/words.service.ts, frontend/store/api.ts.

export type Role = 'TRAINER' | 'ADMIN' | string;
export type Gender = 'MALE' | 'FEMALE';

export interface PublicUser {
  id: string;
  firstName: string | null;
  lastName: string | null;
  gender: Gender | null;
  email: string;
  role: Role;
  status: string;
  emailVerified: boolean;
  phoneNumber: string | null;
  phoneVerified: boolean;
  /** Public URL of the profile photo (PUT /auth/me/avatar), or null. */
  avatarUrl: string | null;
  kycStatus: string;
  originCountryId: string | null;
  countryId: string | null;
  dialectId: string | null;
  dialectTag: string | null;
  dialectVariantId: string | null;
  dialectVariantTag: string | null;
  onboardingComplete: boolean;
  referralCode: string;
  emailNotificationsEnabled: boolean;
  smsNotificationsEnabled: boolean;
  twoFactorEmailEnabled: boolean;
  twoFactorSmsEnabled: boolean;
  marketingNotificationsEnabled: boolean;
  blogNewsNotificationsEnabled: boolean;
  courseNotificationsEnabled: boolean;
  trainerRating?: string | null;
  walletBalance?: string;
  pendingScoringTokens?: string;
  pendingScoringCount?: number;
  wordRecordingsCount?: number;
  onAuditHold: boolean;
}

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: PublicUser;
}

export interface PendingOtp {
  otpRequired: true;
  ticket: string;
  expiresInSeconds: number;
}

export function isPendingOtp(value: AuthResult | PendingOtp): value is PendingOtp {
  return (value as PendingOtp).otpRequired === true;
}

export interface Country {
  id: string;
  code: string;
  name: string;
  currencyCode: string;
}

export interface Dialect {
  id: string;
  tag: string;
  name: string;
}

export type DialectVariant = Dialect;

export type WordTrainingDirection = 'ENGLISH_TO_DIALECT' | 'DIALECT_TO_ENGLISH';
export type NoiseRating = 'NOISY' | 'FAIR' | 'QUIET';

export interface WordTrainingSession {
  sessionId: string;
  dialectTag: string;
  dialectName: string;
  reverseTrainingEnabled: boolean;
  termsVersion: string;
}

export interface WordTrainingAssignment {
  assignmentId: string;
  wordId: string | null;
  direction: WordTrainingDirection;
  promptText: string | null;
  sourceAudioUrl?: string | null;
  sourceLanguage: string;
  responseLanguage: string;
  dialectTag: string | null;
  dialectKeyboardLayout: string | null;
  phraseTierJustReached: boolean;
}

export interface UploadUrlResult {
  uploadUrl: string;
  key: string;
  bucket: string;
  expiresInSeconds: number;
}

export interface SubmitRecordingResult {
  recordingId: string;
  status: 'saved';
  direction: WordTrainingDirection;
  validationScore: number | null;
}

export interface SpellingSuggestion {
  text: string;
  source: 'community' | 'ai';
}

export type SubmissionStatus =
  'PENDING' | 'TRANSCRIBED' | 'REJECTED' | 'SCORED' | 'SETTLED' | 'EXPIRED';

export interface TrainerSubmissionSummary {
  id: string;
  promptText: string;
  dialectTag: string;
  status: SubmissionStatus;
  tokensSpent: string;
  score: string | null;
  compositeScore: string | null;
  payoutTokenAmount: string | null;
  audioUrl: string | null;
  rejectionReason: string | null;
  createdAt: string;
  scoredAt: string | null;
  settledAt: string | null;
}

export interface SubmissionsPage {
  items: TrainerSubmissionSummary[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface LocalCurrency {
  code: string;
  usdExchangeRate: string;
  updatedAt: string | null;
}

export interface TrainerDashboardSummary {
  balance: string;
  lockedBalance: string;
  tokenUsdRate: number;
  taskTokenCost: string;
  scoringSlaMinutes: number;
  recordingRoundTimeoutSeconds: number;
  recordingRoundMaxTimeoutSeconds: number;
  minWithdrawalTokens: string;
  withdrawableBalanceTokens: string;
  localCurrency: LocalCurrency | null;
  balanceInLocalCurrency: string | null;
  trainingEarningsTokens: string;
  referralEarningsTokens: string;
  totalTokensSinceJoin: string;
  paidOutTokens: string;
  pendingPayoutTokens: string;
  completedTasksForWithdrawal: number;
  minCompletedTasksForWithdrawal?: number;
  fundedTokens?: string;
  otherCreditsTokens?: string;
  monthlyEarnings?: { month: string; amount: string }[];
  recentActivity: {
    id: string;
    type: string;
    amount: string;
    reference: string;
    createdAt: string;
  }[];
  referrals: { code: string; invitedCount: number };
}

// --- Notifications inbox (services/api/src/notifications) ---

export type SystemUpdateKind = 'MAINTENANCE' | 'COURSE' | 'BLOG' | 'MESSAGE';

export interface InboxNotification {
  id: string;
  readAt: string | null;
  createdAt: string;
  update: {
    id: string;
    kind: SystemUpdateKind;
    title: string;
    message: string;
    href: string | null;
    createdAt: string;
  };
}

export interface NotificationsPage {
  items: InboxNotification[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
  unreadCount: number;
}

// --- Wallet reads (services/api/src/wallet) ---

export interface TrainerReport {
  from: string;
  to: string;
  totals: {
    recordings: number;
    scoredRecordings: number;
    avgScore: number | string | null;
    avgCompositeScore: number | string | null;
    trainingEarningsTokens: string;
    referralEarningsTokens: string;
    totalEarningsTokens: string;
    totalTokensSinceJoin: string;
    otherCreditsTokens: string;
    availableBalanceTokens: string;
    heldBalanceTokens: string;
    totalWithdrawnTokens: string;
  };
  daily: { date: string; recordings: number; earningsTokens: string }[];
}

export type EarningsRange = 'today' | 'week' | 'month' | 'year';

export interface EarningsChart {
  range: EarningsRange;
  buckets: { label: string; amount: string | number }[];
}

export interface LedgerItem {
  id: string;
  type: string;
  amount: string;
  reference: string;
  createdAt: string;
}

export interface LedgerPage {
  items: LedgerItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface OtpRequestResult {
  otpRequestId: string;
  expiresInSeconds: number;
}

export interface AvatarUploadUrl {
  uploadUrl: string;
  key: string;
  expiresInSeconds: number;
}

// --- GET /settings/public (no auth). Only the fields the app reads. ---

export interface PublicSettings {
  domainConversationTaskEnabled?: boolean;
  dialectValidationTaskEnabled?: boolean;
  dialectValidationPayoutTokens?: string | null;
  dialectValidationMinSeconds?: number;
  trainingEconomyEnabled?: boolean;
  phoneVerificationRequired?: boolean;
  manualPhoneVerificationEnabled?: boolean;
  isFlutterwavePayoutsEnabled?: boolean;
  isStripePayoutsEnabled?: boolean;
  isPlatformPayoutEnabled?: boolean;
  isCryptoWithdrawalsEnabled?: boolean;
  withdrawalsEnabled?: boolean;
  withdrawalsDisabledMessage?: string | null;
  allowedWithdrawalCurrencies?: string | null;
  allowedWithdrawalNetworks?: string | null;
  isKycRequiredForWithdrawals?: boolean;
  kycMinWithdrawalTokens?: string | null;
  vdclEnabled?: boolean;
}

// --- Domain Conversation task (services/api/src/domain-conversations) ---

export interface DomainConversationAssignment {
  assignmentId: string;
  promptId: string;
  domain: string;
  promptText: string;
  dialectTag: string;
  dialectName: string;
  minDurationSeconds: number;
  maxDurationSeconds: number;
}

export interface DomainConversationSubmission {
  id: string;
  status: SubmissionStatus;
  tokensSpent: string;
  compositeScore: string | null;
  payoutTokenAmount: string | null;
  rejectionReason: string | null;
  durationMs: number;
  audioUrl: string | null;
  createdAt: string;
  scoredAt: string | null;
  settledAt: string | null;
  prompt: { domain: string; text: string } | null;
}

export interface DomainConversationPage {
  items: DomainConversationSubmission[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

// --- Dialect Validation task (services/api/src/word-validation) ---

export interface ValidationItem {
  recordingId: string;
  audioUrl: string;
  wordOptions: { id: string; text: string }[];
  dialectTag: string;
  dialectName: string;
  presentmentToken: string;
}

export type ValidationFlag =
  | 'WRONG_DIALECT'
  | 'NO_AUDIO'
  | 'UNCLEAR_NOISY'
  | 'MULTIPLE_SPEAKERS'
  | 'TOO_FAST'
  | 'TOO_SLOW'
  | 'NO_WORD_MATCH';

export interface ValidationResult {
  validationId: string;
  rewarded: boolean;
  rewardAmount: string | null;
  misplaced: boolean;
}

// --- KYC (services/api/src/kyc) ---

export type KycStatus =
  'NOT_STARTED' | 'IN_PROGRESS' | 'IN_REVIEW' | 'APPROVED' | 'DECLINED' | 'ABANDONED' | 'EXPIRED';

export interface KycStatusResult {
  kycStatus: KycStatus;
  kycVerifiedAt: string | null;
}

export interface KycSession {
  sessionId: string;
  url: string;
  provider: 'self';
}

// --- WhatsApp peer phone verification (services/api/src/whatsapp-validator) ---

export interface Integration {
  id: string;
  slug: string;
  name?: string;
  feeTokenAmount?: string | null;
}

export type WhatsappRequestStatus =
  'PENDING' | 'CLAIMED' | 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';

export interface WhatsappRequest {
  id: string;
  phoneNumber: string;
  status: WhatsappRequestStatus;
  feeTokenAmount: string;
  verifiedAt: string | null;
  rejectedAt: string | null;
  expiresAt: string;
  createdAt: string;
  validatorPhoneNumber: string | null;
  validatorFirstName: string | null;
  validatorLastName: string | null;
}

export interface WhatsappRequestCreated {
  requestId: string;
  code: string;
  feeTokenAmount: string;
  expiresAt: string;
}

// --- Payout accounts (services/api/src/wallet/payout-accounts.controller.ts) ---

export type PayoutAccountType = 'BANK' | 'MOBILE_MONEY' | 'STRIPE_CONNECT' | 'STABLECOIN_WALLET';

export interface PayoutAccount {
  id: string;
  type: PayoutAccountType;
  country: string;
  currency: string;
  provider: string;
  isDefault: boolean;
  verificationStatus: 'UNVERIFIED' | 'PENDING' | 'VERIFIED' | 'FAILED';
  bankCode: string | null;
  bankName: string | null;
  accountNumberMasked: string | null;
  accountName: string | null;
  mobileMoneyNetwork: string | null;
  mobileMoneyNumberMasked: string | null;
  stripeConnectAccountId: string | null;
  stripeDetailsSubmitted: boolean | null;
  stripePayoutsEnabled: boolean | null;
  stablecoinAsset: string | null;
  stablecoinNetwork: string | null;
  walletAddressMasked: string | null;
  lastUsedAt: string | null;
  createdAt: string;
}

export interface Bank {
  code: string;
  name: string;
}

// --- Voice Dataset Contributor Licence (services/api/src/vdcl) ---

export type VdclVersionStatus =
  | 'DRAFT'
  | 'PENDING_COMPILATION'
  | 'PENDING_REVIEW'
  | 'PENDING_COUNTERSIGNATURE'
  | 'ACTIVE'
  | 'SUPERSEDED'
  | 'WITHDRAWN'
  | 'SUSPENDED'
  | 'REJECTED'
  | 'AMENDMENT_PENDING';

export type VdclPurpose =
  | 'ASR_TRAINING'
  | 'TTS_TRAINING'
  | 'LLM_TRAINING'
  | 'LINGUISTIC_RESEARCH'
  | 'DATASET_REDISTRIBUTION'
  | 'PUBLIC_PROMOTION'
  | 'BIOMETRIC_PROCESSING';

export interface VdclReadiness {
  ready: boolean;
  blockers: { requirement: string; detail: string; actionable: boolean }[];
  inventory: {
    eligibleCount: number;
    excludedCount: number;
    exclusionsByReason: Record<string, number>;
    totalDurationMs: string;
    transcriptCount: number;
    meanCompositeScore: number | null;
  } | null;
  dialectTags: string[];
  existingAgreement: {
    id: string;
    licenceKey: string;
    withdrawnAt: string | null;
    activeVersionId: string | null;
  } | null;
  coverage: {
    activeVersion: {
      versionId: string;
      version: number;
      countersignedAt: string | null;
      recordingCount: number;
    } | null;
    inFlightVersion: { versionId: string; version: number; status: VdclVersionStatus } | null;
    uncoveredCount: number;
  };
}

export interface VdclVersionSummary {
  versionId: string;
  version: number;
  status: VdclVersionStatus;
  licenceKey: string;
  dialectTags: string[];
  withdrawn: boolean;
  recordingCount: number | null;
  blockerMessage: string | null;
  rejectionReason: string | null;
  rejectedAt: string | null;
  signedAt: string | null;
  countersignedAt: string | null;
  createdAt: string;
}

export interface VdclReview {
  versionId: string;
  version: number;
  status: VdclVersionStatus;
  licenceKey: string;
  dialectTags: string[];
  termsVersion: string | null;
  manifestHash: string | null;
  signedAt: string | null;
  countersignedAt: string | null;
  purposes: { purpose: VdclPurpose; wordingVersion: string }[];
  manifest: {
    manifestKey: string;
    recordingCount: number;
    totalDurationMs: string;
    transcriptCount: number;
    excludedCount: number;
    meanCompositeScore: string | number | null;
    compiledAt: string;
  } | null;
}

export interface VdclDraftResult {
  versionId: string;
  version: number;
  licenceKey: string;
  compiled: boolean;
  compilationError: string | null;
  recordingCount: number | null;
}

export interface VdclSignResult {
  versionId: string;
  status: VdclVersionStatus;
  signedAt: string | null;
  countersignedAt: string | null;
}

export interface VdclDocumentLink {
  url: string;
  expiresInSeconds: number;
}

export interface VdclShareLink {
  verificationUrl: string;
  licenceKey: string;
  version: number;
  status: VdclVersionStatus;
}
