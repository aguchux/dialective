import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, View } from 'react-native';

import { DownloadButton, type DownloadSpec } from '../../components/DownloadButton';
import { Chips, SearchBar } from '../../components/ListControls';
import { LedgerRow } from '../../components/LedgerRow';
import { Body, ErrorBanner } from '../../components/ui';
import { errorMessage } from '../../lib/errors';
import { EXPORT_PAGE_SIZE, fetchLedgerPage, type LedgerPath } from '../../lib/queries';
import type { LedgerItem, LedgerPage } from '../../lib/types';
import { space, useTheme } from '../../theme';
import { ledgerLabel, type LedgerFilter } from './ledger-labels';

/** CSV download of a ledger list, with the same search and filter it shows. */
export function ledgerDownload(
  slug: string,
  path: LedgerPath,
  q: string,
  types: readonly string[],
): DownloadSpec<LedgerItem> {
  return {
    slug,
    noun: 'entries',
    fetchPage: (page) => fetchLedgerPage(path, page, q, types, EXPORT_PAGE_SIZE),
    columns: [
      { header: 'Date', value: (r) => r.createdAt },
      { header: 'Type', value: (r) => ledgerLabel(r.type) },
      { header: 'Type code', value: (r) => r.type },
      { header: 'Amount (DL)', value: (r) => r.amount },
      { header: 'Reference', value: (r) => r.reference },
    ],
  };
}

/**
 * The "smart table" of ledger entries: search, filter chips, infinite
 * scroll and pull to refresh. Earnings and Tokens both use it.
 */
export function LedgerList({
  query,
  header,
  search,
  onSearch,
  searchPlaceholder,
  filters,
  filterIndex,
  onFilter,
  emptyText,
  bottomInset,
  onRefresh,
  download,
}: {
  query: UseInfiniteQueryResult<InfiniteData<LedgerPage>>;
  header: ReactElement;
  search: string;
  onSearch: (next: string) => void;
  searchPlaceholder: string;
  filters: LedgerFilter[];
  filterIndex: number;
  onFilter: (index: number) => void;
  emptyText: string;
  bottomInset: number;
  /** Also refetch the header's own queries on pull-to-refresh. */
  onRefresh?: () => void;
  /** Adds a Download (CSV) button beside the search box. */
  download?: DownloadSpec<LedgerItem>;
}) {
  const t = useTheme();
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const total = query.data?.pages[0]?.total;
  return (
    <FlatList
      data={items}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: space.lg, gap: space.sm, paddingBottom: bottomInset }}
      keyboardShouldPersistTaps="handled"
      refreshControl={
        <RefreshControl
          refreshing={query.isRefetching && !query.isFetchingNextPage}
          onRefresh={() => {
            onRefresh?.();
            void query.refetch();
          }}
          tintColor={t.accent}
          colors={[t.accent]}
        />
      }
      onEndReachedThreshold={0.4}
      onEndReached={() => {
        if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
      }}
      ListHeaderComponent={
        <View style={{ gap: space.md, marginBottom: space.sm }}>
          {header}
          <SearchBar
            value={search}
            onChange={onSearch}
            placeholder={searchPlaceholder}
            trailing={download ? <DownloadButton spec={download} /> : undefined}
          />
          <Chips
            options={filters.map((f, i) => ({ key: String(i), label: f.label }))}
            value={String(filterIndex)}
            onChange={(key) => onFilter(Number(key))}
          />
          {total !== undefined ? (
            <Body muted>
              {total} entr{total === 1 ? 'y' : 'ies'}
            </Body>
          ) : null}
          {query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : null}
        </View>
      }
      ListEmptyComponent={
        query.isLoading ? <ActivityIndicator color={t.accent} /> : <Body muted>{emptyText}</Body>
      }
      ListFooterComponent={
        query.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
      }
      renderItem={({ item }) => <LedgerRow item={item} />}
    />
  );
}
