import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './api';
import type {
  DomainConversationPage,
  EarningsChart,
  Integration,
  KycStatusResult,
  PayoutAccount,
  PublicSettings,
  TrainerSubmissionSummary,
  WhatsappRequest,
  EarningsRange,
  LedgerPage,
  NotificationsPage,
  SubmissionsPage,
  SubmissionStatus,
  TrainerDashboardSummary,
  TrainerReport,
  VdclReadiness,
  VdclReview,
  VdclVersionSummary,
} from './types';

export const queryKeys = {
  dashboard: ['wallet', 'dashboard'] as const,
  report: ['wallet', 'report'] as const,
  earningsChart: (range: EarningsRange) => ['wallet', 'earnings-chart', range] as const,
  earnings: ['wallet', 'earnings'] as const,
  activity: ['wallet', 'activity'] as const,
  conversations: ['domain-conversations', 'mine'] as const,
  settings: ['settings', 'public'] as const,
  kyc: ['kyc', 'status'] as const,
  payoutAccounts: ['payout-accounts'] as const,
  whatsapp: ['whatsapp-validator', 'mine'] as const,
  integrations: ['integrations'] as const,
  recordings: (q: string, status: string) => ['words', 'mine', q, status] as const,
  recordingsAll: ['words', 'mine'] as const,
  inReview: ['words', 'mine', 'in-review'] as const,
  notifications: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
  licence: ['vdcl'] as const,
  licenceReadiness: ['vdcl', 'readiness'] as const,
  licenceVersions: ['vdcl', 'versions'] as const,
  licenceReview: (id: string) => ['vdcl', 'review', id] as const,
};

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.get<TrainerDashboardSummary>('/wallet/dashboard'),
  });
}

/** Lifetime totals (signup until now): recordings, scored, average scores, earnings. */
export function useReport() {
  return useQuery({
    queryKey: queryKeys.report,
    queryFn: () => api.get<TrainerReport>('/wallet/report'),
  });
}

export function useEarningsChart(range: EarningsRange) {
  return useQuery({
    queryKey: queryKeys.earningsChart(range),
    queryFn: () => api.get<EarningsChart>('/wallet/earnings-chart', { range }),
  });
}

const LEDGER_PAGE_SIZE = 20;
/** The largest page the api's list DTOs accept; used when downloading a whole list. */
export const EXPORT_PAGE_SIZE = 50;

export type LedgerPath = '/wallet/earnings' | '/wallet/activity';

/** One page of ledger entries; the list and its CSV download share it. */
export function fetchLedgerPage(
  path: LedgerPath,
  page: number,
  q: string,
  types: readonly string[],
  pageSize = LEDGER_PAGE_SIZE,
) {
  const type = types.join(',');
  return api.get<LedgerPage>(path, {
    page,
    pageSize,
    q: q || undefined,
    type: type || undefined,
  });
}

function useLedger(path: LedgerPath, key: readonly string[], q: string, types: readonly string[]) {
  const type = types.join(',');
  return useInfiniteQuery({
    queryKey: [...key, q, type],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchLedgerPage(path, pageParam, q, types),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Earning ledger entries (training, referral and course credits), searchable. */
export function useEarnings(q = '', types: readonly string[] = []) {
  return useLedger('/wallet/earnings', queryKeys.earnings, q, types);
}

/** Every ledger entry on the wallet, searchable by reference or type name. */
export function useWalletActivity(q = '', types: readonly string[] = []) {
  return useLedger('/wallet/activity', queryKeys.activity, q, types);
}

/** Status groups the Recordings screen filters by. */
export const RECORDING_FILTERS = {
  all: { label: 'All', statuses: [] as SubmissionStatus[] },
  review: { label: 'In review', statuses: ['PENDING', 'TRANSCRIBED'] as SubmissionStatus[] },
  scored: { label: 'Scored', statuses: ['SCORED', 'SETTLED'] as SubmissionStatus[] },
  rejected: { label: 'Rejected', statuses: ['REJECTED', 'EXPIRED'] as SubmissionStatus[] },
} as const;

export type RecordingFilter = keyof typeof RECORDING_FILTERS;

const RECORDINGS_PAGE_SIZE = 20;

/** One page of word recordings; the list and its CSV download share it. */
export function fetchRecordingsPage(
  page: number,
  q: string,
  filter: RecordingFilter,
  pageSize = RECORDINGS_PAGE_SIZE,
) {
  const status = RECORDING_FILTERS[filter].statuses.join(',');
  return api.get<SubmissionsPage>('/words/mine', {
    page,
    pageSize,
    status: status || undefined,
    q: q || undefined,
  });
}

export function useMyRecordings(q = '', filter: RecordingFilter = 'all', enabled = true) {
  const status = RECORDING_FILTERS[filter].statuses.join(',');
  return useInfiniteQuery({
    enabled,
    queryKey: queryKeys.recordings(q, status),
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchRecordingsPage(pageParam, q, filter),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** How many word recordings sit in one status group (one row fetched, total read). */
export function useRecordingCount(filter: RecordingFilter) {
  const status = RECORDING_FILTERS[filter].statuses.join(',');
  return useQuery({
    queryKey: [...queryKeys.recordingsAll, 'count', status],
    queryFn: () =>
      api.get<SubmissionsPage>('/words/mine', {
        page: 1,
        pageSize: 1,
        status: status || undefined,
      }),
    select: (page) => page.total,
  });
}

/** Recordings still waiting for ASR or scoring. */
export function useInReviewCount() {
  return useRecordingCount('review');
}

export function fetchNotificationsPage(page: number) {
  return api.get<NotificationsPage>('/notifications', { page });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchNotificationsPage(pageParam),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Unread badge for the bell and the launcher; polls like the web bell (60 s). */
export function useUnreadCount() {
  return useQuery({
    queryKey: queryKeys.unread,
    queryFn: () => api.get<NotificationsPage>('/notifications', { page: 1 }),
    select: (page) => page.unreadCount,
    refetchInterval: 60_000,
  });
}

export function useMarkNotificationRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.patch<{ id: string; read: true }>(`/notifications/${id}/read`),
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

export function useMarkAllNotificationsRead() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<{ updated: number }>('/notifications/read-all'),
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.notifications }),
  });
}

/**
 * The trainer's Domain Conversation takes, shaped like word recordings so
 * one list component plays and renders both.
 */
/** One page of Domain Conversation takes, shaped like word recordings. */
export async function fetchConversationsPage(
  page: number,
  q: string,
  filter: RecordingFilter,
  pageSize = RECORDINGS_PAGE_SIZE,
): Promise<SubmissionsPage> {
  const status = RECORDING_FILTERS[filter].statuses.filter((s) => s !== 'TRANSCRIBED').join(',');
  const result = await api.get<DomainConversationPage>('/domain-conversations/mine', {
    page,
    pageSize,
    status: status || undefined,
    q: q || undefined,
  });
  return {
    ...result,
    items: result.items.map((item): TrainerSubmissionSummary => ({
      id: item.id,
      promptText: item.prompt?.text ?? 'Conversation',
      dialectTag: '',
      status: item.status,
      tokensSpent: item.tokensSpent,
      score: null,
      compositeScore: item.compositeScore,
      payoutTokenAmount: item.payoutTokenAmount,
      audioUrl: item.audioUrl,
      rejectionReason: item.rejectionReason,
      createdAt: item.createdAt,
      scoredAt: item.scoredAt,
      settledAt: item.settledAt,
    })),
  };
}

/**
 * The trainer's Domain Conversation takes, shaped like word recordings so
 * one list component plays and renders both.
 */
export function useMyConversations(q = '', filter: RecordingFilter = 'all', enabled = true) {
  const status = RECORDING_FILTERS[filter].statuses.filter((s) => s !== 'TRANSCRIBED').join(',');
  return useInfiniteQuery({
    enabled,
    queryKey: [...queryKeys.conversations, q, status],
    initialPageParam: 1,
    queryFn: ({ pageParam }) => fetchConversationsPage(pageParam, q, filter),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Admin feature flags the trainer app reads (no auth needed). */
export function usePublicSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => api.get<PublicSettings>('/settings/public', undefined, false),
    staleTime: 5 * 60_000,
  });
}

export function useKycStatus(pollWhileOpen = false) {
  return useQuery({
    queryKey: queryKeys.kyc,
    queryFn: () => api.get<KycStatusResult>('/kyc/status'),
    // The result only reaches the client by polling (no push for KYC).
    refetchInterval: (query) =>
      pollWhileOpen && ['IN_PROGRESS', 'IN_REVIEW'].includes(query.state.data?.kycStatus ?? '')
        ? 10_000
        : false,
  });
}

export function usePayoutAccounts() {
  return useQuery({
    queryKey: queryKeys.payoutAccounts,
    queryFn: () => api.get<PayoutAccount[]>('/payout-accounts'),
  });
}

/** The trainer's latest WhatsApp peer-verification request, polled while it can still change. */
export function useWhatsappRequest(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.whatsapp,
    queryFn: () => api.get<WhatsappRequest | null>('/whatsapp-validator/requests/mine'),
    enabled,
    refetchInterval: (query) =>
      ['PENDING', 'CLAIMED'].includes(query.state.data?.status ?? '') ? 5_000 : false,
  });
}

export function useIntegrations() {
  return useQuery({
    queryKey: queryKeys.integrations,
    queryFn: () => api.get<Integration[]>('/integrations'),
    staleTime: 5 * 60_000,
  });
}

/**
 * Licensing is admin-gated (`vdclEnabled`); every /vdcl route 403s while it
 * is off, so nothing is fetched until the flag says it is open.
 */
export function useLicenceEnabled() {
  const settings = usePublicSettings();
  return settings.data?.vdclEnabled === true;
}

/** Readiness plus how far the active licence reaches (uncovered recordings). */
export function useLicenceReadiness(enabled = true) {
  return useQuery({
    queryKey: queryKeys.licenceReadiness,
    queryFn: () => api.get<VdclReadiness>('/vdcl/readiness'),
    enabled,
    // It scans every recording the trainer has, so don't refetch on every focus.
    staleTime: 2 * 60_000,
  });
}

export function useLicenceVersions(enabled = true) {
  return useQuery({
    queryKey: queryKeys.licenceVersions,
    queryFn: () => api.get<VdclVersionSummary[]>('/vdcl/versions'),
    enabled,
    // A draft compiles server-side; poll until it is ready to sign.
    refetchInterval: (query) =>
      (query.state.data ?? []).some((v) => ['DRAFT', 'PENDING_COMPILATION'].includes(v.status))
        ? 5_000
        : false,
  });
}

export function useLicenceReview(versionId: string | undefined) {
  return useQuery({
    queryKey: queryKeys.licenceReview(versionId ?? ''),
    queryFn: () => api.get<VdclReview>(`/vdcl/versions/${versionId}/review`),
    enabled: !!versionId,
    refetchInterval: (query) =>
      ['DRAFT', 'PENDING_COMPILATION'].includes(query.state.data?.status ?? '') ? 3_000 : false,
  });
}
