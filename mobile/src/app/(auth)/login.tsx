import { Link, router } from 'expo-router';
import { useRef, useState } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import {
  Body,
  Button,
  ErrorBanner,
  Field,
  Screen,
  Title,
  type TextInputHandle,
} from '@/components/ui';
import { errorMessage } from '@/lib/errors';
import { space, useTheme } from '@/theme';

export default function LoginScreen() {
  const t = useTheme();
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef<TextInputHandle>(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const pending = await signIn(email.trim().toLowerCase(), password);
      if (pending) {
        router.push({
          pathname: '/verify-otp',
          params: { ticket: pending.ticket, email: email.trim().toLowerCase(), purpose: 'login' },
        });
      }
      // On success without 2FA the root navigator's guards swap to the app.
    } catch (err) {
      setError(errorMessage(err, 'Unable to sign in.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.brand}>
        <Image
          source={require('../../../assets/icon.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={[styles.brandName, { color: t.accent }]}>Dialect Library</Text>
      </View>
      <Title sub="Sign in to record your dialect and earn Dial.">Welcome back</Title>
      <ErrorBanner message={error} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
      />
      <Field
        ref={passwordRef}
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => void submit()}
      />
      <Button label="Sign in" onPress={() => void submit()} loading={busy} />
      <Link href="/forgot-password" style={[styles.link, { color: t.accent }]}>
        Forgot password?
      </Link>
      <View style={styles.footer}>
        <Body muted>New to Dialect Library?</Body>
        <Link href="/register" style={[styles.link, { color: t.accent }]}>
          Create an account
        </Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: space.xxl * 1.5 },
  brand: { alignItems: 'center', gap: space.sm, marginBottom: space.md },
  logo: { width: 72, height: 72 },
  brandName: { fontSize: 18, fontWeight: '900' },
  link: { fontSize: 15, fontWeight: '800', textAlign: 'center', paddingVertical: space.xs },
  footer: { alignItems: 'center', gap: space.xs, marginTop: space.md },
});
