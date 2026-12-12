import { useInfiniteQuery, useQuery } from '@tanstack/react-query';

import { api } from './api';
import type { SubmissionsPage, TrainerDashboardSummary } from './types';

export const queryKeys = {
  dashboard: ['wallet', 'dashboard'] as const,
  recordings: ['words', 'mine'] as const,
};

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => api.get<TrainerDashboardSummary>('/wallet/dashboard'),
  });
}

const PAGE_SIZE = 20;

export function useMyRecordings() {
  return useInfiniteQuery({
    queryKey: queryKeys.recordings,
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      api.get<SubmissionsPage>('/words/mine', { page: pageParam, pageSize: PAGE_SIZE }),
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });
}
