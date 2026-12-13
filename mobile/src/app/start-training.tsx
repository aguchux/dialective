import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { SubHeader } from '@/components/SubHeader';
import { Body, Card, ErrorBanner, Screen } from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { formatDl } from '@/lib/format';
import { useDashboard, usePublicSettings } from '@/lib/queries';
import { radius, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

/**
 * Where every training session starts: the task types the trainer can run
 * right now, each launching its full-screen task. Metrics and history live
 * on the Trainings screen.
 */
export default function StartTrainingScreen() {
  const t = useTheme();
  const { user } = useAuth();
  const settings = usePublicSettings();
  const dashboard = useDashboard();
  const conversationsOn = !!settings.data?.domainConversationTaskEnabled;
  const validationOn =
    !!settings.data?.dialectValidationTaskEnabled &&
    Number(settings.data?.dialectValidationPayoutTokens ?? 0) > 0;
  const held = !!user?.onAuditHold;
  const d = dashboard.data;

  useFocusEffect(
    useCallback(() => {
      void dashboard.refetch();
      void settings.refetch();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- refetch fns are stable
    }, []),
  );

  return (
    <Screen
      refreshing={dashboard.isRefetching}
      onRefresh={() => {
        void dashboard.refetch();
        void settings.refetch();
      }}
    >
      <SubHeader title="Start training" />
      <Body muted>Pick a task. Each one opens full screen; you can stop any time.</Body>
      {held ? (
        <ErrorBanner message="Your account is under review, so training is paused. We'll notify you when it's cleared." />
      ) : null}
      {dashboard.error ? <ErrorBanner message={errorMessage(dashboard.error)} /> : null}

      <Task
        icon="text"
        title="Words & sentences"
        text="See or hear a word or sentence and say it in your dialect."
        meta={d ? `Stakes ${formatDl(d.taskTokenCost)} · paid when scored` : undefined}
        href="/train"
        disabled={held}
      />
      {conversationsOn ? (
        <Task
          icon="chatbubbles"
          title="Domain conversation"
          text="Answer an everyday scenario out loud, in a longer natural reply."
          meta="15–60 second recordings"
          href="/conversation"
          disabled={held}
        />
      ) : null}
      {validationOn ? (
        <Task
          icon="checkmark-done-circle"
          title="Dialect validation"
          text="Listen to other trainers and confirm the word they said."
          meta={`Earn ${formatDl(settings.data?.dialectValidationPayoutTokens)} per check · no stake`}
          href="/validate"
          disabled={held}
        />
      ) : null}

      <Card>
        <Text style={{ color: t.ink, fontSize: 16, fontWeight: '900' }}>
          Tips for approved recordings
        </Text>
        <Body muted>• Record somewhere quiet, with no other voices.</Body>
        <Body muted>• Hold the phone about a hand’s width from your mouth.</Body>
        <Body muted>• Hold the microphone button while you speak; let go when you finish.</Body>
      </Card>
    </Screen>
  );
}

function Task({
  icon,
  title,
  text,
  meta,
  href,
  disabled,
}: {
  icon: IconName;
  title: string;
  text: string;
  meta?: string;
  href: Href;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${text}`}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => router.push(href)}
      style={({ pressed }) => [
        styles.task,
        {
          backgroundColor: t.surface,
          borderColor: t.line,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.taskIcon, { backgroundColor: t.accent }]}>
        <Ionicons name={icon} size={26} color={t.onAccent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ color: t.ink, fontSize: 17, fontWeight: '900' }}>{title}</Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{text}</Text>
        {meta ? (
          <Text style={{ color: t.accent, fontSize: 12, fontWeight: '800' }}>{meta}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={20} color={t.muted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: space.md,
  },
  taskIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
