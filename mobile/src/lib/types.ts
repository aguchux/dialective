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
