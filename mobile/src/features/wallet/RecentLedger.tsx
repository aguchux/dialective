import type { InfiniteData, UseInfiniteQueryResult } from '@tanstack/react-query';

import { RECENT_COUNT, RecentSection } from '../../components/ListControls';
import { LedgerRow } from '../../components/LedgerRow';
import type { LedgerPage } from '../../lib/types';

/** The newest ledger entries from a list query, with "See more" to the full list. */
export function RecentLedger({
  title,
  query,
  onSeeMore,
  emptyText,
}: {
  title: string;
  query: UseInfiniteQueryResult<InfiniteData<LedgerPage>>;
  onSeeMore: () => void;
  emptyText: string;
}) {
  const items = query.data?.pages[0]?.items.slice(0, RECENT_COUNT) ?? [];
  const total = query.data?.pages[0]?.total;
  return (
    <RecentSection
      title={title}
      onSeeMore={onSeeMore}
      seeMoreLabel={total && total > items.length ? `See all ${total}` : 'See more'}
      loading={query.isLoading}
      emptyText={emptyText}
    >
      {items.map((item) => (
        <LedgerRow key={item.id} item={item} />
      ))}
    </RecentSection>
  );
}
