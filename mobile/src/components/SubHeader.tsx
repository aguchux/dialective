import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { space, useTheme } from '../theme';

/** Goes back one step; with no history (a deep link, a cold start) it lands on Home. */
export function goBack() {
  if (router.canGoBack()) router.back();
  else router.navigate('/');
}

/** The round back arrow every non-home screen shows at its top left. */
export function BackButton({ onPress }: { onPress?: () => void }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Back"
      hitSlop={10}
      onPress={onPress ?? goBack}
      style={({ pressed }) => [
        styles.back,
        { backgroundColor: t.surface, borderColor: t.line, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Ionicons name="chevron-back" size={22} color={t.ink} />
    </Pressable>
  );
}

/** Header for screens pushed over the tabs: a back button, the title, an optional action. */
export function SubHeader({
  title,
  action,
  onBack,
}: {
  title: string;
  action?: ReactNode;
  /** Replaces the default back behaviour, e.g. to step back inside a wizard. */
  onBack?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={styles.row}>
      <BackButton onPress={onBack} />
      <Text style={[styles.title, { color: t.ink }]} numberOfLines={1}>
        {title}
      </Text>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { flex: 1, fontSize: 22, fontWeight: '900' },
});
