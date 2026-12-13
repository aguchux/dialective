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
  /** `icon` is drawn before the label, e.g. a payment brand's logo. */
  options: readonly { key: K; label: string; icon?: ReactNode }[];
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
            {option.icon}
            <Text style={{ color: selected ? t.onAccent : t.ink, fontWeight: '800' }}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** A section title with an optional "See more" link on the right. */
export function SectionTitle({
  title,
  onSeeAll,
  linkLabel = 'See more',
}: {
  title: string;
  onSeeAll?: () => void;
  linkLabel?: string;
}) {
  const t = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[styles.h2, { color: t.ink }]}>{title}</Text>
      {onSeeAll ? (
        <Pressable
          onPress={onSeeAll}
          hitSlop={8}
          accessibilityRole="link"
          accessibilityLabel={`${linkLabel}: ${title}`}
        >
          <Text style={{ color: t.accent, fontWeight: '800' }}>{linkLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** How many of the newest items an overview screen shows before "See more". */
export const RECENT_COUNT = 10;

/**
 * An overview screen's preview of a list: its newest items, then a
 * full-width "See more" that opens the dedicated, searchable list.
 */
export function RecentSection({
  title,
  onSeeMore,
  seeMoreLabel,
  loading,
  emptyText,
  children,
}: {
  title: string;
  onSeeMore: () => void;
  /** e.g. "See all 132 recordings"; defaults to "See more". */
  seeMoreLabel?: string;
  loading: boolean;
  emptyText: string;
  /** The rows; nothing (or an empty array) shows `emptyText`. */
  children: ReactNode;
}) {
  const t = useTheme();
  const hasRows = Array.isArray(children) ? children.length > 0 : !!children;
  return (
    <View style={{ gap: space.sm }}>
      <SectionTitle title={title} onSeeAll={onSeeMore} />
      {hasRows ? (
        children
      ) : (
        <Text style={{ color: t.muted, fontSize: 15 }}>{loading ? 'Loading…' : emptyText}</Text>
      )}
      {hasRows ? (
        <Pressable
          onPress={onSeeMore}
          accessibilityRole="link"
          style={({ pressed }) => [
            styles.seeMore,
            { borderColor: t.line, backgroundColor: t.surface, opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Text style={{ color: t.accent, fontWeight: '800' }}>{seeMoreLabel ?? 'See more'}</Text>
          <Ionicons name="chevron-forward" size={16} color={t.accent} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  seeMore: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingVertical: space.sm + 2,
  },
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
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: space.md,
    paddingVertical: 6,
  },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  h2: { fontSize: 18, fontWeight: '900' },
});
