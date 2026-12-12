import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState, type ComponentProps } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Easing,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTheme } from '../theme';

/**
 * The centre launcher, the same design as CrowdCTV's (apps/mobile
 * components/launcher.tsx): one big round button with the Dialect Library
 * mark floats at the bottom centre instead of a tab bar. A tap fans out a
 * ring of round actions; dragging around the button spins the ring to reveal
 * more. A long press is the button's own action (the caller decides).
 * Tapping an action runs it and closes the ring; tapping the button or
 * outside closes it. The next action beyond either end peeks in, dimmed.
 *
 * Spin hint: the first time the ring opens after the app starts or returns
 * to the foreground, it turns by about one and a half actions and back, so
 * people see it spins. Skipped when Reduce Motion is on.
 */

export type IconName = ComponentProps<typeof Ionicons>['name'];

export type RingItem = {
  key: string;
  icon: IconName;
  label: string;
  run: () => void;
  tone?: 'primary';
  disabled?: boolean;
  /** The screen you are on. */
  active?: boolean;
  badge?: number;
};

const ITEM = 58;
const RADIUS = 128;
/** Degrees between actions on the ring. */
const STEP = 38;
/** The first action sits here (just above the left horizon); later ones follow clockwise. */
const START = 166;
/** Degrees past either end of the ring where the next action still shows, dimmed. */
const PEEK = 30;
const HINT_DEG = STEP * 1.5;
const HINT_MS = 520;
export const LAUNCHER_SIZE = 84;

const MARK = require('../../assets/notification-icon.png');

/** Distance from the screen bottom to the launcher button. */
export function useLauncherBottom() {
  const inset = useSafeAreaInsets();
  return Math.max(inset.bottom, 12) + 14;
}

/** Bottom padding a tab screen needs so its last row clears the launcher. */
export function useLauncherClearance() {
  return useLauncherBottom() + LAUNCHER_SIZE + 16;
}

export function RingLauncher({
  items,
  open,
  onOpenChange,
  onLongPress,
  bottom,
  size = LAUNCHER_SIZE,
  label,
  longPressLabel,
}: {
  items: RingItem[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLongPress?: () => void;
  /** Distance from the container's bottom edge to the button. */
  bottom: number;
  size?: number;
  label: string;
  longPressLabel?: string;
}) {
  const t = useTheme();
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [rot, setRot] = useState(0);
  const [anim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    Animated.spring(anim, {
      toValue: open ? 1 : 0,
      useNativeDriver: true,
      friction: 7,
      tension: 70,
    }).start();
  }, [open, anim]);

  // Spin hint, armed at launch and whenever the app comes back to the foreground.
  const hintRef = useRef<{
    armed: boolean;
    v: Animated.Value;
    running: boolean;
    reduceMotion: boolean;
  } | null>(null);
  useEffect(() => {
    const hint = (hintRef.current ??= {
      armed: true,
      v: new Animated.Value(0),
      running: false,
      reduceMotion: false,
    });
    void AccessibilityInfo.isReduceMotionEnabled().then((on) => {
      hint.reduceMotion = on;
    });
    const id = hint.v.addListener(({ value }) => setRot(value));
    let last = AppState.currentState;
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'active' && last !== 'active') hint.armed = true;
      last = next;
    });
    return () => {
      hint.v.removeListener(id);
      sub.remove();
    };
  }, []);

  const maxRot = Math.max(0, (items.length - 1) * STEP - (START - 14));

  function playHint() {
    const hint = hintRef.current;
    if (!hint) return;
    hint.armed = false;
    const to = Math.min(HINT_DEG, maxRot);
    if (hint.reduceMotion || to <= 0) return;
    hint.running = true;
    hint.v.setValue(0);
    Animated.sequence([
      Animated.delay(220), // let the ring spring open first
      Animated.timing(hint.v, {
        toValue: to,
        duration: HINT_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(hint.v, {
        toValue: 0,
        duration: HINT_MS,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start(() => {
      hint.running = false;
    });
  }

  function stopHint() {
    const hint = hintRef.current;
    if (!hint?.running) return;
    hint.v.stopAnimation();
    hint.running = false;
  }

  // A new set of actions starts from the first one.
  const keys = items.map((i) => i.key).join('|');
  const [shownKeys, setShownKeys] = useState(keys);
  if (shownKeys !== keys) {
    setShownKeys(keys);
    setRot(0);
  }

  const cx = (box?.w ?? 0) / 2;
  const cy = (box?.h ?? 0) - bottom - size / 2;

  // Spin: the ring follows the finger's angle round the button's centre. A
  // tap on empty space closes the ring. Read only by the gesture callbacks.
  const [geom] = useState(() => ({
    cx: 0,
    cy: 0,
    maxRot: 0,
    rot: 0,
    a0: 0,
    r0: 0,
    close: () => {},
    stopHint: () => {},
  }));
  useEffect(() => {
    Object.assign(geom, { cx, cy, maxRot, rot, close: () => onOpenChange(false), stopHint });
  });
  const [pan] = useState(() => {
    const angleAt = (x: number, y: number) =>
      (Math.atan2(geom.cy - y, x - geom.cx) * 180) / Math.PI;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: (_e, s) => Math.abs(s.dx) + Math.abs(s.dy) > 8,
      onPanResponderGrant: (_e, s) => {
        geom.stopHint();
        geom.a0 = angleAt(s.x0, s.y0);
        geom.r0 = geom.rot;
      },
      onPanResponderMove: (_e, s) => {
        let d = angleAt(s.moveX, s.moveY) - geom.a0;
        if (d > 180) d -= 360;
        if (d < -180) d += 360;
        setRot(Math.min(geom.maxRot, Math.max(0, geom.r0 + d)));
      },
      onPanResponderRelease: (_e, s) => {
        if (Math.abs(s.dx) + Math.abs(s.dy) < 8) geom.close();
      },
    });
  });

  function onLayout(e: LayoutChangeEvent) {
    const { width, height } = e.nativeEvent.layout;
    setBox({ w: width, h: height });
  }

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="box-none" onLayout={onLayout}>
      {box && (
        <View
          style={[StyleSheet.absoluteFill, open && styles.backdrop]}
          pointerEvents={open ? 'auto' : 'none'}
          accessibilityLabel={open ? 'Close menu' : undefined}
          {...(open ? pan.panHandlers : {})}
        >
          {items.map((it, i) => {
            const deg = START - i * STEP + rot;
            const outside = Math.max(-deg, deg - 180);
            if (outside > PEEK) return null;
            const vis = outside <= 0 ? 1 : 0.35;
            const rad = (deg * Math.PI) / 180;
            const dx = RADIUS * Math.cos(rad);
            const dy = -RADIUS * Math.sin(rad);
            const primary = it.tone === 'primary';
            return (
              <Animated.View
                key={it.key}
                pointerEvents={open && vis === 1 ? 'auto' : 'none'}
                style={[
                  styles.itemWrap,
                  {
                    left: cx - (ITEM + 24) / 2,
                    top: cy - ITEM / 2,
                    opacity: Animated.multiply(anim, vis),
                    transform: [
                      {
                        translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }),
                      },
                      {
                        translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }),
                      },
                      { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) },
                    ],
                  },
                ]}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={it.badge ? `${it.label}, ${it.badge} new` : it.label}
                  accessibilityState={{ disabled: !!it.disabled, selected: !!it.active }}
                  disabled={it.disabled}
                  onPress={() => {
                    onOpenChange(false);
                    it.run();
                  }}
                  style={[
                    styles.item,
                    { backgroundColor: t.surface, borderColor: t.line },
                    primary && { backgroundColor: t.accent, borderColor: t.accent },
                    it.active && { borderColor: t.accent, borderWidth: 2 },
                    it.disabled && { opacity: 0.4 },
                  ]}
                >
                  <Ionicons name={it.icon} color={primary ? t.onAccent : t.ink} size={24} />
                  {!!it.badge && (
                    <View
                      style={[styles.badge, { backgroundColor: t.danger, borderColor: t.surface }]}
                    >
                      <Text style={styles.badgeText}>{it.badge > 9 ? '9+' : it.badge}</Text>
                    </View>
                  )}
                </Pressable>
                <Text style={styles.itemLabel} numberOfLines={1}>
                  {it.label}
                </Text>
              </Animated.View>
            );
          })}
        </View>
      )}
      {box && (
        <View
          style={[
            styles.mainWrap,
            { left: cx - size, top: cy - size, width: size * 2, height: size * 2 },
          ]}
          pointerEvents="box-none"
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={longPressLabel ? `Long press: ${longPressLabel}` : undefined}
            accessibilityState={{ expanded: open }}
            accessibilityActions={
              onLongPress ? [{ name: 'longpress', label: longPressLabel }] : undefined
            }
            onAccessibilityAction={(e) =>
              e.nativeEvent.actionName === 'longpress' && onLongPress?.()
            }
            onPress={() => {
              if (open) stopHint();
              onOpenChange(!open);
              if (!open && hintRef.current?.armed) playHint();
            }}
            onLongPress={onLongPress}
            delayLongPress={550}
            style={({ pressed }) => [
              styles.main,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: t.accentDark,
                borderColor: open ? t.onAccent : t.accent,
              },
              pressed && { transform: [{ scale: 0.94 }] },
            ]}
          >
            <Image
              source={MARK}
              style={{ width: size * 0.5, height: size * 0.5 }}
              resizeMode="contain"
              accessibilityIgnoresInvertColors
            />
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  itemWrap: { position: 'absolute', alignItems: 'center', width: ITEM + 24 },
  item: {
    width: ITEM,
    height: ITEM,
    borderRadius: ITEM / 2,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemLabel: {
    marginTop: 4,
    fontSize: 11,
    fontWeight: '700',
    color: '#ffffff',
    textShadowColor: 'rgba(0,0,0,0.85)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  badgeText: { fontSize: 11, fontWeight: '800', color: '#ffffff' },
  mainWrap: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  main: {
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
});
