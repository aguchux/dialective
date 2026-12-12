import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, space, useTheme } from '../theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** A two-up metric card: icon and label, a big value, and a short line under it. */
export function Metric({
  icon,
  label,
  value,
  sub,
  onPress,
}: {
  icon: IconName;
  label: string;
  value: string;
  sub: string;
  onPress?: () => void;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${label}: ${value}, ${sub}`}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        styles.metric,
        { backgroundColor: t.surface, borderColor: t.line, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={styles.metricTop}>
        <View style={[styles.metricIcon, { backgroundColor: t.accentSoft }]}>
          <Ionicons name={icon} size={16} color={t.accent} />
        </View>
        <Text style={[styles.metricLabel, { color: t.muted }]}>{label}</Text>
      </View>
      <Text style={[styles.metricValue, { color: t.ink }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text style={[styles.metricSub, { color: t.muted }]} numberOfLines={2}>
        {sub}
      </Text>
    </Pressable>
  );
}

export function MetricGrid({ children }: { children: ReactNode }) {
  return <View style={styles.grid}>{children}</View>;
}

/** A label and value on one line, for detail cards. */
export function Line({ label, value }: { label: string; value: string }) {
  const t = useTheme();
  return (
    <View style={styles.line}>
      <Text style={{ color: t.muted, fontSize: 15, flexShrink: 1 }}>{label}</Text>
      <Text style={{ color: t.ink, fontSize: 15, fontWeight: '800' }}>{value}</Text>
    </View>
  );
}

export function num(value: number | string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

export function pct(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return `${num(value).toFixed(1)}%`;
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  metric: {
    width: '48.5%',
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
    gap: 4,
  },
  metricTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  metricIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricLabel: { fontSize: 13, fontWeight: '800' },
  metricValue: { fontSize: 22, fontWeight: '900' },
  metricSub: { fontSize: 12, fontWeight: '600' },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
});
