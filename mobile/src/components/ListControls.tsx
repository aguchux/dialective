import Ionicons from '@expo/vector-icons/Ionicons';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { radius, space, useTheme } from '../theme';

/**
 * The search box every list screen shares. Debounce the value before
 * querying. `trailing` sits to its right (the list's Download button).
 */
export function SearchBar({
  value,
  onChange,
  placeholder,
  trailing,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  trailing?: ReactNode;
}) {
  const t = useTheme();
  const box = (
    <View
      style={[
        styles.search,
        { backgroundColor: t.surface, borderColor: t.line },
        trailing ? { flex: 1 } : null,
      ]}
    >
      <Ionicons name="search" size={18} color={t.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={t.muted}
        style={[styles.searchInput, { color: t.ink }]}
        returnKeyType="search"
        autoCorrect={false}
        autoCapitalize="none"
        accessibilityLabel={placeholder}
      />
      {value ? (
        <Pressable onPress={() => onChange('')} hitSlop={8} accessibilityLabel="Clear search">
          <Ionicons name="close-circle" size={18} color={t.muted} />
        </Pressable>
      ) : null}
    </View>
  );
  if (!trailing) return box;
  return (
    <View style={styles.searchRow}>
      {box}
      {trailing}
    </View>
  );
}

/** A single-choice row of filter chips; scrolls sideways when it doesn't fit. */
export function Chips<K extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { key: K; label: string }[];
  value: K;
  onChange: (next: K) => void;
}) {
  const t = useTheme();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chips}
    >
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(option.key)}
            style={[
              styles.chip,
              {
                backgroundColor: selected ? t.accent : t.surface,
                borderColor: selected ? t.accent : t.line,
              },
            ]}
          >
            <Text style={{ color: selected ? t.onAccent : t.ink, fontWeight: '800' }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A section title with an optional "See all" link on the right. */
export function SectionTitle({ title, onSeeAll }: { title: string; onSeeAll?: () => void }) {
  const t = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.h2, { color: t.ink }]}>{title}</Text>
      {onSeeAll ? (
        <Pressable onPress={onSeeAll} hitSlop={8} accessibilityRole="button">
          <Text style={{ color: t.accent, fontWeight: '800' }}>See all</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    minHeight: 46,
  },
  searchRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  searchInput: { flex: 1, fontSize: 16, paddingVertical: space.sm },
  chips: { flexDirection: 'row', gap: space.sm },
  chip: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h2: { fontSize: 18, fontWeight: '900' },
});
