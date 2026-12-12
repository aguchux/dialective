import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, type ComponentProps } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SubHeader } from '@/components/SubHeader';
import { Body, ErrorBanner } from '@/components/ui';
import { pushTargetUrl } from '@/features/notifications/push-target';
import { WEB_BASE_URL } from '@/lib/config';
import { errorMessage } from '@/lib/errors';
import { formatDate } from '@/lib/format';
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from '@/lib/queries';
import type { InboxNotification, SystemUpdateKind } from '@/lib/types';
import { radius, space, useTheme } from '@/theme';

type IconName = ComponentProps<typeof Ionicons>['name'];

const KIND_ICON: Record<SystemUpdateKind, IconName> = {
  MAINTENANCE: 'construct',
  COURSE: 'school',
  BLOG: 'newspaper',
  MESSAGE: 'chatbubble-ellipses',
};

/** The in-app inbox: the same SystemUpdate notifications as the web bell. */
export default function NotificationsScreen() {
  const t = useTheme();
  const query = useNotifications();
  const markRead = useMarkNotificationRead();
  const markAll = useMarkAllNotificationsRead();
  const { refetch } = query;

  useFocusEffect(
    useCallback(() => {
      void refetch();
    }, [refetch]),
  );

  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  const unread = query.data?.pages[0]?.unreadCount ?? 0;

  function open(item: InboxNotification) {
    if (!item.readAt) markRead.mutate(item.id);
    const url = pushTargetUrl(item.update.href, WEB_BASE_URL);
    if (url) void WebBrowser.openBrowserAsync(url);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: t.bg }}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={query.isRefetching && !query.isFetchingNextPage}
            onRefresh={() => void query.refetch()}
            tintColor={t.accent}
            colors={[t.accent]}
          />
        }
        onEndReachedThreshold={0.4}
        onEndReached={() => {
          if (query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
        }}
        ListHeaderComponent={
          <View style={{ gap: space.md, marginBottom: space.sm }}>
            <SubHeader
              title="Notifications"
              action={
                unread > 0 ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => markAll.mutate()}
                    disabled={markAll.isPending}
                    hitSlop={8}
                  >
                    <Text style={{ color: t.accent, fontWeight: '800' }}>Mark all read</Text>
                  </Pressable>
                ) : undefined
              }
            />
            {unread > 0 ? <Body muted>{unread} unread</Body> : null}
            {query.isError ? <ErrorBanner message={errorMessage(query.error)} /> : null}
          </View>
        }
        ListEmptyComponent={
          query.isLoading ? (
            <ActivityIndicator color={t.accent} style={{ marginTop: space.xl }} />
          ) : (
            <View style={styles.empty}>
              <Ionicons name="notifications-off-outline" size={40} color={t.muted} />
              <Body muted>You&apos;re all caught up.</Body>
            </View>
          )
        }
        ListFooterComponent={
          query.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : undefined
        }
        renderItem={({ item }) => <Row item={item} onPress={() => open(item)} />}
      />
    </SafeAreaView>
  );
}

function Row({ item, onPress }: { item: InboxNotification; onPress: () => void }) {
  const t = useTheme();
  const unread = !item.readAt;
  const hasLink = !!pushTargetUrl(item.update.href, WEB_BASE_URL);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${unread ? 'Unread. ' : ''}${item.update.title}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: unread ? t.accentSoft : t.surface,
          borderColor: unread ? t.accent : t.line,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <View style={[styles.icon, { backgroundColor: unread ? t.accent : t.surfaceMuted }]}>
        <Ionicons
          name={KIND_ICON[item.update.kind] ?? 'notifications'}
          size={18}
          color={unread ? t.onAccent : t.muted}
        />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[styles.title, { color: t.ink }]}>{item.update.title}</Text>
        <Text style={{ color: t.muted, fontSize: 14, lineHeight: 20 }}>{item.update.message}</Text>
        <Text style={{ color: t.muted, fontSize: 12, fontWeight: '600' }}>
          {formatDate(item.createdAt)}
        </Text>
      </View>
      {hasLink ? <Ionicons name="open-outline" size={16} color={t.muted} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  list: { padding: space.lg, gap: space.sm, paddingBottom: space.xxl },
  row: {
    flexDirection: 'row',
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: space.md,
    alignItems: 'flex-start',
  },
  icon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 16, fontWeight: '800' },
  empty: { alignItems: 'center', gap: space.sm, marginTop: space.xl },
});
