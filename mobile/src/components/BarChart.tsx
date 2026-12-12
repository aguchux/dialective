import { StyleSheet, Text, View } from 'react-native';

import { space, useTheme } from '../theme';

/**
 * A small bar chart drawn with plain Views (no chart library): one bar per
 * bucket, scaled to the largest value, with a few labels underneath.
 */
export function BarChart({
  buckets,
  height = 120,
  maxLabels = 6,
}: {
  buckets: { label: string; amount: number }[];
  height?: number;
  maxLabels?: number;
}) {
  const t = useTheme();
  const max = Math.max(0, ...buckets.map((b) => b.amount));
  const every = Math.max(1, Math.ceil(buckets.length / maxLabels));
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel={`Chart of ${buckets.length} periods, highest ${max.toFixed(2)} DL`}
    >
      <View style={[styles.bars, { height }]}>
        {buckets.map((b, i) => (
          <View key={`${b.label}-${i}`} style={styles.barSlot}>
            <View
              style={{
                height: max > 0 ? Math.max(2, (b.amount / max) * height) : 2,
                backgroundColor: b.amount > 0 ? t.accent : t.line,
                borderRadius: 4,
              }}
            />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {buckets.map((b, i) => (
          <Text
            key={`${b.label}-${i}-l`}
            style={[styles.label, { color: t.muted }]}
            numberOfLines={1}
          >
            {i % every === 0 ? b.label : ''}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3 },
  barSlot: { flex: 1, justifyContent: 'flex-end' },
  labels: { flexDirection: 'row', gap: 3, marginTop: space.xs },
  label: { flex: 1, fontSize: 9, fontWeight: '600', textAlign: 'center' },
});
