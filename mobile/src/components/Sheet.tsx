import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useTheme } from '../theme';

const SCREEN_H = Dimensions.get('window').height;
/** Drag the sheet down past this many points (or flick it) to dismiss. */
const DISMISS_DISTANCE = 110;

/** Bottom padding that keeps a sheet's inputs above the on-screen keyboard. */
function useKeyboardHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvent, (e) => setHeight(e.endCoordinates.height));
    const hide = Keyboard.addListener(hideEvent, () => setHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return height;
}

/**
 * The app's pull-up sheet: every confirmation, choice and code entry uses
 * it instead of a system alert. It slides up over a dimmed backdrop; tap the
 * backdrop, drag the handle down, or press Android back to dismiss (unless
 * `dismissable` is false, e.g. while a request is running).
 */
export function Sheet({
  visible,
  onClose,
  dismissable = true,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  dismissable?: boolean;
  children: ReactNode;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardHeight();
  const [mounted, setMounted] = useState(visible);
  const [translate] = useState(() => new Animated.Value(SCREEN_H));
  const [backdrop] = useState(() => new Animated.Value(0));
  // Mount as soon as it should show (state adjusted during render, not in
  // an effect); unmounting waits for the slide-out to finish.
  if (visible && !mounted) setMounted(true);

  // Open: mount, then slide up. Close: slide down, then unmount.
  useEffect(() => {
    if (visible) {
      Animated.parallel([
        Animated.spring(translate, {
          toValue: 0,
          useNativeDriver: true,
          damping: 22,
          stiffness: 220,
          mass: 0.9,
        }),
        Animated.timing(backdrop, { toValue: 1, duration: 200, useNativeDriver: true }),
      ]).start();
    } else {
      Keyboard.dismiss();
      Animated.parallel([
        Animated.timing(translate, {
          toValue: SCREEN_H,
          duration: 220,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(backdrop, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start(({ finished }) => {
        if (finished) setMounted(false);
      });
    }
  }, [visible, translate, backdrop]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) =>
          dismissable && g.dy > 6 && Math.abs(g.dy) > Math.abs(g.dx),
        onPanResponderMove: (_, g) => {
          if (g.dy > 0) translate.setValue(g.dy);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dy > DISMISS_DISTANCE || g.vy > 1.2) {
            onClose();
          } else {
            Animated.spring(translate, { toValue: 0, useNativeDriver: true }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translate, { toValue: 0, useNativeDriver: true }).start();
        },
      }),
    [dismissable, onClose, translate],
  );

  const requestClose = () => {
    if (dismissable) onClose();
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={requestClose}
    >
      <View style={styles.root}>
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: backdrop }]}>
          <Pressable
            style={[StyleSheet.absoluteFill, styles.backdrop]}
            onPress={requestClose}
            accessibilityRole="button"
            accessibilityLabel="Close"
          />
        </Animated.View>
        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            {
              backgroundColor: t.surface,
              borderColor: t.line,
              paddingBottom: Math.max(insets.bottom, space.lg) + keyboard,
              maxHeight: SCREEN_H - insets.top - space.xl,
              transform: [{ translateY: translate }],
            },
          ]}
        >
          <View {...pan.panHandlers} style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: t.line }]} />
          </View>
          <ScrollView
            bounces={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(10, 6, 16, 0.55)' },
  sheet: {
    borderTopLeftRadius: radius.lg + 8,
    borderTopRightRadius: radius.lg + 8,
    borderWidth: 1,
    borderBottomWidth: 0,
  },
  handleArea: { alignItems: 'center', paddingTop: space.md, paddingBottom: space.sm },
  handle: { width: 44, height: 5, borderRadius: 3 },
  content: { paddingHorizontal: space.lg, paddingTop: space.sm, gap: space.md },
});
