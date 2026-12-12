import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Body, Button, Checkbox, ErrorBanner } from '../../components/ui';
import { space, useTheme } from '../../theme';

/**
 * Quality Recording Affirmation Checklist. api decides when it's due (at
 * session start or periodically) and 403s nextAssignment with
 * qracRequired + the checklist text until the trainer signs.
 */
export function QracSheet({
  visible,
  checklist,
  signing,
  error,
  onSign,
  onEndSession,
}: {
  visible: boolean;
  checklist: string[];
  signing: boolean;
  error: string | null;
  onSign: () => void;
  onEndSession: () => void;
}) {
  const t = useTheme();
  // The parent mounts this only while a check-in is pending, so every
  // opening starts with nothing ticked.
  const [checked, setChecked] = useState<boolean[]>(() => checklist.map(() => false));

  const allChecked = checked.length > 0 && checked.every(Boolean);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onEndSession}>
      <SafeAreaView style={[styles.flex, { backgroundColor: t.bg }]}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.kicker, { color: t.accent }]}>Quality check-in</Text>
          <Text style={[styles.title, { color: t.ink }]}>Confirm the recording checklist</Text>
          <Body muted>
            Tick each item to confirm it’s true for the recordings you’re about to make.
          </Body>
          <ErrorBanner message={error} />
          <View style={{ gap: space.sm }}>
            {checklist.map((item, i) => (
              <Checkbox
                key={item}
                checked={!!checked[i]}
                label={item}
                onChange={(next) =>
                  setChecked((prev) => prev.map((value, j) => (j === i ? next : value)))
                }
              />
            ))}
          </View>
          <Button
            label="I confirm — continue"
            disabled={!allChecked}
            loading={signing}
            onPress={onSign}
          />
          <Button label="End session" variant="ghost" onPress={onEndSession} />
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, paddingBottom: space.xxl },
  kicker: { fontSize: 14, fontWeight: '800' },
  title: { fontSize: 24, fontWeight: '900' },
});
