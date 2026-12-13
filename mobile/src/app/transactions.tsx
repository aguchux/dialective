import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubHeader } from '@/components/SubHeader';
import { ACTIVITY_FILTERS } from '@/features/wallet/ledger-labels';
import { LedgerList, ledgerDownload } from '@/features/wallet/LedgerList';
import { useDebounced } from '@/lib/hooks';
import { useWalletActivity } from '@/lib/queries';
import { space, useTheme } from '@/theme';

/** Every wallet transaction: search, filter, CSV download and infinite scroll. */
export default function TransactionsScreen() {
  const t = useTheme();
  const [search, setSearch] = useState('');
  const [filterIndex, setFilterIndex] = useState(0);
  const q = useDebounced(search.trim(), 350);
  const activity = useWalletActivity(q, ACTIVITY_FILTERS[filterIndex].types);
  const { refetch } = activity;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <LedgerList
        query={activity}
        bottomInset={space.xxl}
        search={search}
        onSearch={setSearch}
        searchPlaceholder="Search transactions"
        filters={ACTIVITY_FILTERS}
        download={ledgerDownload(
          'token-transactions',
          '/wallet/activity',
          q,
          ACTIVITY_FILTERS[filterIndex].types,
        )}
        filterIndex={filterIndex}
        onFilter={setFilterIndex}
        emptyText={q ? `No transactions match “${q}”.` : 'No transactions yet.'}
        header={<SubHeader title="Transactions" />}
      />
    </SafeAreaView>
  );
}
