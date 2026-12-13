import LottieView, { type AnimationObject } from 'lottie-react-native';
import { useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { markWelcomeSeen } from '@/lib/prefs';
import { radius, space, useTheme } from '@/theme';

interface Slide {
  key: string;
  animation: AnimationObject;
  kicker: string;
  title: string;
  text: string;
}

// Metro bundles the Lottie JSON through require().
const SLIDES: Slide[] = [
  {
    key: 'record',
    animation: require('../../assets/lottie/record.json'),
    kicker: 'Speak your dialect',
    title: 'Your voice keeps your language alive',
    text: 'Hold the microphone and say short words and sentences in the dialect you grew up speaking.',
  },
  {
    key: 'validate',
    animation: require('../../assets/lottie/validate.json'),
    kicker: 'Quality first',
    title: 'Every recording is checked',
    text: 'Speech recognition and fellow speakers score each take, so clear, quiet recordings score best.',
  },
  {
    key: 'earn',
    animation: require('../../assets/lottie/earn.json'),
    kicker: 'Earn as you train',
    title: 'Get paid in Dial (DL)',
    text: 'Scored recordings, conversations and validations earn Dial tokens you can track in your wallet.',
  },
  {
    key: 'ready',
    animation: require('../../assets/lottie/ready.json'),
    kicker: 'You’re ready',
    title: 'Train anywhere, anytime',
    text: 'Get notified when there’s something new, and pick up right where you left off.',
  },
];

/**
 * First-launch welcome: four swipeable slides with Lottie animations. The
 * last slide's button (or Skip) records that the welcome was seen; the root
 * navigator then moves on to sign-in, or straight home when a session is
 * already stored.
 */
export default function WelcomeScreen() {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const list = useRef<FlatList<Slide>>(null);
  const last = index === SLIDES.length - 1;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next !== index && next >= 0 && next < SLIDES.length) setIndex(next);
  };

  const finish = async () => {
    if (leaving) return;
    setLeaving(true);
    // The root navigator's guard reads this flag and leaves the welcome.
    await markWelcomeSeen();
  };

  const next = () => {
    if (last) {
      void finish();
      return;
    }
    list.current?.scrollToIndex({ index: index + 1, animated: true });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={[styles.flex, { backgroundColor: t.bg }]}>
      <View style={styles.top}>
        <Text style={[styles.brand, { color: t.accent }]}>Dialect Library</Text>
        {!last ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => void finish()}
            hitSlop={12}
            style={[styles.skip, { backgroundColor: t.surfaceMuted }]}
          >
            <Text style={{ color: t.muted, fontWeight: '800' }}>Skip</Text>
          </Pressable>
        ) : null}
      </View>

      <FlatList
        ref={list}
        data={SLIDES}
        keyExtractor={(s) => s.key}
        horizontal
        pagingEnabled
        bounces={false}
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
        renderItem={({ item, index: i }) => (
          <View style={[styles.slide, { width }]}>
            <LottieView
              source={item.animation}
              autoPlay={i === index}
              loop
              style={{ width: Math.min(width * 0.8, 340), height: Math.min(width * 0.8, 340) }}
            />
            <Text style={[styles.kicker, { color: t.accent }]}>{item.kicker}</Text>
            <Text style={[styles.title, { color: t.ink }]}>{item.title}</Text>
            <Text style={[styles.text, { color: t.muted }]}>{item.text}</Text>
          </View>
        )}
      />

      <View style={styles.footer}>
        <View style={styles.dots} accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}`}>
          {SLIDES.map((s, i) => (
            <View
              key={s.key}
              style={[
                styles.dot,
                {
                  width: i === index ? 26 : 8,
                  backgroundColor: i === index ? t.accent : t.line,
                },
              ]}
            />
          ))}
        </View>
        <Button label={last ? 'Get started' : 'Next'} loading={leaving} onPress={next} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    minHeight: 48,
  },
  brand: { fontSize: 18, fontWeight: '900' },
  skip: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill },
  slide: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: space.xl,
    gap: space.md,
  },
  kicker: { fontSize: 14, fontWeight: '900', textTransform: 'uppercase', letterSpacing: 1 },
  title: { fontSize: 27, fontWeight: '900', textAlign: 'center' },
  text: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
  footer: { paddingHorizontal: space.lg, paddingBottom: space.lg, gap: space.lg },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
});
