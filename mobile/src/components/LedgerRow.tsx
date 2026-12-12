import { StyleSheet, Text, View } from 'react-native';

import { formatDate, formatDl, humanizeEnum } from '../lib/format';
import type { LedgerItem } from '../lib/types';
import { radius, space, useTheme } from '../theme';

/** One wallet ledger entry: its type and date, and the signed DL amount. */
export function LedgerRow({ item }: { item: LedgerItem }) {
  const t = useTheme();
  const amount = Number(item.amount);
  return (
    <View style={[styles.row, { borderColor: t.line, backgroundColor: t.surface }]}>
      <View style={{ flex: 1 }}>
        <Text style={[styles.type, { color: t.ink }]}>{humanizeEnum(item.type)}</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>{formatDate(item.createdAt)}</Text>
      </View>
      <Text style={[styles.amount, { color: amount >= 0 ? t.success : t.danger }]}>
        {amount >= 0 ? '+' : ''}
        {formatDl(amount)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    gap: space.md,
  },
  type: { fontSize: 15, fontWeight: '800' },
  amount: { fontSize: 15, fontWeight: '900' },
});
