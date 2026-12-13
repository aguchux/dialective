import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubHeader } from '@/components/SubHeader';
import { EARNING_FILTERS } from '@/features/wallet/ledger-labels';
import { LedgerList, ledgerDownload } from '@/features/wallet/LedgerList';
import { useDebounced } from '@/lib/hooks';
import { useEarnings } from '@/lib/queries';
import { space, useTheme } from '@/theme';

/** Every earning: search, filter, CSV download and infinite scroll. */
export default function EarningsHistoryScreen() {
  const t = useTheme();
  const [search, setSearch] = useState('');
  const [filterIndex, setFilterIndex] = useState(0);
  const q = useDebounced(search.trim(), 350);
  const history = useEarnings(q, EARNING_FILTERS[filterIndex].types);
  const { refetch } = history;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <LedgerList
        query={history}
        bottomInset={space.xxl}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search earnings"
        filters={EARNING_FILTERS}
        download={ledgerDownload(
          'earnings',
          '/wallet/earnings',
          q,
          EARNING_FILTERS[filterIndex].types,
        )}
        filterIndex={filterIndex}
        onFilter={setFilterIndex}
        emptyText={
          q ? `No earnings match “${q}”.` : 'No earnings yet. Approved recordings earn Dial.'
        }
        header={<SubHeader title="All earnings" />}
      />
    </SafeAreaView>
  );
}
