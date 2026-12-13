import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text } from 'react-native';

import { useTheme } from '@/theme';

/** Small outlined "Withdraw" button for the top of a balance card (accent background). */
export function WithdrawChip() {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Withdraw"
      onPress={() => router.push('/withdraw')}
      hitSlop={8}
      style={({ pressed }) => [
        styles.chip,
        { borderColor: t.onAccent, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name="arrow-up" size={14} color={t.onAccent} />
      <Text style={[styles.label, { color: t.onAccent }]}>Withdraw</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  label: { fontSize: 13, fontWeight: '800' },
});
