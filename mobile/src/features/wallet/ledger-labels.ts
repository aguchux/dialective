// Same labels as the web dashboard's activityLabels
// (frontend/components/trainer/TrainerDashboard.tsx), so a trainer sees one
// name for an entry on web and mobile. Unknown types fall back to the
// humanized enum, so a new api type never renders blank. No runtime imports:
// the node test runner loads this file directly.

const LABELS: Record<string, string> = {
  DEPOSIT: 'DL funding',
  TRAINING_PAYOUT: 'Training payout',
  TASK_SPEND: 'Task payment',
  TASK_LOCK: 'DL held for task',
  TASK_REFUND: 'Held DL returned',
  WITHDRAWAL: 'Payout request',
  WITHDRAWAL_REVERSED: 'Payout returned',
  REFERRAL_COMMISSION: 'Referral bonus',
  REFERRAL_FUNDING_BONUS: 'Funding referral bonus',
  REFERRAL_PAYOUT_BONUS: 'Training referral bonus',
  DISTRIBUTOR_BULK_ALLOCATION: 'Credit funding',
  DISTRIBUTOR_FUNDING_BONUS: 'Distributor funding bonus',
  DISTRIBUTOR_PAYOUT_BONUS: 'Distributor payout bonus',
  SUB_DISTRIBUTOR_ADJUSTMENT: 'Sub-distributor adjustment',
  ADMIN_FUNDING: 'Admin funding',
  ADMIN_ADJUSTMENT: 'Wallet correction',
  STARTUP_BONUS: 'Startup bonus',
  COURSE_COMPLETION_REWARD: 'Course completion bonus',
  TESTIMONY_APPROVED_REWARD: 'Testimony reward',
  PHONE_VERIFICATION_FEE: 'Phone verification fee',
  PHONE_VERIFICATION_FEE_REFUND: 'Phone verification fee refunded',
  P2P_ESCROW_LOCK: 'P2P escrow lock',
  P2P_ESCROW_REFUND: 'P2P escrow returned',
  P2P_ESCROW_RELEASE: 'P2P escrow released',
  P2P_ESCROW_CREDIT: 'P2P DL purchase',
  VALIDATION_REWARD: 'Validation reward',
  WHATSAPP_VALIDATION_FEE: 'WhatsApp verification fee',
  WHATSAPP_VALIDATION_PAYOUT: 'WhatsApp verification reward',
  NO_AUDIO_BONUS_CLAWBACK: 'Bonus reversed (no audio)',
  KYC_REVIEW_FEE: 'ID review fee',
  KYC_REVIEW_FEE_REFUND: 'ID review fee refunded',
};

export function ledgerLabel(type: string): string {
  return (
    LABELS[type] ??
    type
      .toLowerCase()
      .split('_')
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ')
  );
}

export interface LedgerFilter {
  label: string;
  /** Sent as ?type=a,b; empty means every type the endpoint allows. */
  types: string[];
}

/** Chips on the Earnings history; all are earning types the endpoint allows. */
export const EARNING_FILTERS: LedgerFilter[] = [
  { label: 'All', types: [] },
  { label: 'Training', types: ['TRAINING_PAYOUT'] },
  {
    label: 'Referrals',
    types: ['REFERRAL_COMMISSION', 'REFERRAL_FUNDING_BONUS', 'REFERRAL_PAYOUT_BONUS'],
  },
  { label: 'Courses', types: ['COURSE_COMPLETION_REWARD'] },
];

/** Chips on the Tokens transactions list (GET /wallet/activity). */
export const ACTIVITY_FILTERS: LedgerFilter[] = [
  { label: 'All', types: [] },
  { label: 'Earned', types: ['TRAINING_PAYOUT', 'VALIDATION_REWARD', 'COURSE_COMPLETION_REWARD'] },
  { label: 'Tasks', types: ['TASK_LOCK', 'TASK_REFUND', 'TASK_SPEND'] },
  {
    label: 'Funding',
    types: ['DEPOSIT', 'ADMIN_FUNDING', 'DISTRIBUTOR_BULK_ALLOCATION', 'STARTUP_BONUS'],
  },
  { label: 'Payouts', types: ['WITHDRAWAL', 'WITHDRAWAL_REVERSED'] },
  {
    label: 'Fees',
    types: [
      'PHONE_VERIFICATION_FEE',
      'PHONE_VERIFICATION_FEE_REFUND',
      'WHATSAPP_VALIDATION_FEE',
      'KYC_REVIEW_FEE',
      'KYC_REVIEW_FEE_REFUND',
    ],
  },
];
