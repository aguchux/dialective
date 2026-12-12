import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '../theme';

export interface SelectOption {
  value: string;
  label: string;
}

export function SelectField({
  label,
  value,
  options,
  onChange,
  placeholder = 'Select',
  disabled,
  searchable = true,
}: {
  label: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  searchable?: boolean;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = options.find((o) => o.value === value);
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.ink }]}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${selected?.label ?? placeholder}`}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[
          styles.trigger,
          { backgroundColor: t.surface, borderColor: t.line, opacity: disabled ? 0.5 : 1 },
        ]}
      >
        <Text
          style={{ color: selected ? t.ink : t.muted, fontSize: 16, flex: 1 }}
          numberOfLines={1}
        >
          {selected?.label ?? placeholder}
        </Text>
        <Text style={{ color: t.muted, fontSize: 16 }}>▾</Text>
      </Pressable>
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.sheet, { backgroundColor: t.bg }]}>
          <View style={styles.sheetHeader}>
            <Text style={[styles.sheetTitle, { color: t.ink }]}>{label}</Text>
            <Pressable accessibilityRole="button" onPress={() => setOpen(false)} hitSlop={12}>
              <Text style={{ color: t.accent, fontSize: 16, fontWeight: '800' }}>Close</Text>
            </Pressable>
          </View>
          {searchable && options.length > 8 ? (
            <TextInput
              placeholder="Search"
              placeholderTextColor={t.muted}
              value={query}
              onChangeText={setQuery}
              style={[
                styles.search,
                { borderColor: t.line, color: t.ink, backgroundColor: t.surface },
              ]}
              autoCorrect={false}
            />
          ) : null}
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.value}
            keyboardShouldPersistTaps="handled"
            renderItem={({ item }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: item.value === value }}
                onPress={() => {
                  onChange(item.value);
                  setQuery('');
                  setOpen(false);
                }}
                style={({ pressed }) => [
                  styles.option,
                  { borderColor: t.line, backgroundColor: pressed ? t.surfaceMuted : t.surface },
                ]}
              >
                <Text style={{ color: t.ink, fontSize: 16, flex: 1 }}>{item.label}</Text>
                {item.value === value ? (
                  <Text style={{ color: t.accent, fontWeight: '900' }}>✓</Text>
                ) : null}
              </Pressable>
            )}
            ListEmptyComponent={
              <Text style={{ color: t.muted, padding: space.lg }}>No matches.</Text>
            }
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: space.xs },
  label: { fontSize: 14, fontWeight: '700' },
  trigger: {
    minHeight: 50,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
  },
  sheet: { flex: 1 },
  sheetHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: space.lg,
  },
  sheetTitle: { fontSize: 20, fontWeight: '900' },
  search: {
    marginHorizontal: space.lg,
    marginBottom: space.md,
    minHeight: 46,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    fontSize: 16,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.lg,
    paddingVertical: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
