import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { api } from './api';
import type {
  EarningsChart,
  EarningsRange,
  LedgerPage,
  NotificationsPage,
  SubmissionsPage,
  SubmissionStatus,
  TrainerDashboardSummary,
  TrainerReport,
} from './types';

export const queryKeys = {
  dashboard: ['wallet', 'dashboard'] as const,
  report: ['wallet', 'report'] as const,
  earningsChart: (range: EarningsRange) => ['wallet', 'earnings-chart', range] as const,
  earnings: ['wallet', 'earnings'] as const,
  activity: ['wallet', 'activity'] as const,
  recordings: (q: string, status: string) => ['words', 'mine', q, status] as const,
  recordingsAll: ['words', 'mine'] as const,
  inReview: ['words', 'mine', 'in-review'] as const,
  notifications: ['notifications'] as const,
  unread: ['notifications', 'unread'] as const,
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

function useLedger(path: string, key: readonly string[]) {
  return useInfiniteQuery({
    queryKey: key,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.get<LedgerPage>(path, { page: pageParam, pageSize: LEDGER_PAGE_SIZE }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Earning ledger entries (training, referral and other credits). */
export function useEarnings() {
  return useLedger('/wallet/earnings', queryKeys.earnings);
}

/** Every ledger entry on the wallet. */
export function useWalletActivity() {
  return useLedger('/wallet/activity', queryKeys.activity);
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

export function useMyRecordings(q = '', filter: RecordingFilter = 'all') {
  const status = RECORDING_FILTERS[filter].statuses.join(',');
  return useInfiniteQuery({
    queryKey: queryKeys.recordings(q, status),
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.get<SubmissionsPage>('/words/mine', {
        page: pageParam,
        pageSize: RECORDINGS_PAGE_SIZE,
        status: status || undefined,
        q: q || undefined,
      }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}

/** Recordings still waiting for ASR or scoring. */
export function useInReviewCount() {
  return useQuery({
    queryKey: queryKeys.inReview,
    queryFn: () =>
      api.get<SubmissionsPage>('/words/mine', {
        page: 1,
        pageSize: 1,
        status: 'PENDING,TRANSCRIBED',
      }),
    select: (page) => page.total,
  });
}

export function useNotifications() {
  return useInfiniteQuery({
    queryKey: queryKeys.notifications,
    initialPageParam: 1,
    queryFn: ({ pageParam }) => api.get<NotificationsPage>('/notifications', { page: pageParam }),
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
