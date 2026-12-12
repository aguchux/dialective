import Constants from 'expo-constants';
import { Alert, Share, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { Badge, Body, Button, Card, Screen } from '@/components/ui';
import { webUrl } from '@/lib/config';
import { humanizeEnum } from '@/lib/format';
import { openWeb } from '@/lib/links';
import { space, useTheme } from '@/theme';

export default function ProfileScreen() {
  const t = useTheme();
  const { user, signOut } = useAuth();
  if (!user) return null;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ') || user.email;

  return (
    <Screen>
      <Text style={[styles.h1, { color: t.ink }]}>Profile</Text>
      <Card>
        <Text style={[styles.name, { color: t.ink }]}>{name}</Text>
        <Body muted>{user.email}</Body>
        <View style={styles.badges}>
          {user.dialectTag ? (
            <Badge
              label={`Dialect: ${user.dialectTag}${user.dialectVariantTag ? ` / ${user.dialectVariantTag}` : ''}`}
              tone="accent"
            />
          ) : null}
          <Badge
            label={user.emailVerified ? 'Email verified' : 'Email not verified'}
            tone={user.emailVerified ? 'good' : 'warn'}
          />
          <Badge
            label={`ID check: ${humanizeEnum(user.kycStatus || 'NOT_STARTED')}`}
            tone={user.kycStatus === 'APPROVED' ? 'good' : 'neutral'}
          />
        </View>
      </Card>

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Invite friends</Text>
        <Body muted>
          Share your referral code. You earn a bonus when the people you invite take part.
        </Body>
        <Text style={[styles.code, { color: t.accent }]} selectable>
          {user.referralCode}
        </Text>
        <Button
          label="Share invite link"
          variant="secondary"
          onPress={() =>
            void Share.share({
              message: `Join me on Dialect Library and earn by recording your dialect: ${webUrl(
                `/register?ref=${encodeURIComponent(user.referralCode)}`,
              )}`,
            })
          }
        />
      </Card>

      <Card>
        <Text style={[styles.h2, { color: t.ink }]}>Account</Text>
        <Body muted>
          Phone verification, identity checks, dialect changes, notifications and password changes
          are managed on the website.
        </Body>
        <Button
          label="Manage account on the web"
          variant="secondary"
          onPress={() => void openWeb('/dashboard?view=profile')}
        />
        <Button
          label="Learning Center"
          variant="secondary"
          onPress={() => void openWeb('/learn')}
        />
        <Button label="Help & FAQ" variant="secondary" onPress={() => void openWeb('/faq')} />
      </Card>

      <Button
        label="Sign out"
        variant="danger"
        onPress={() =>
          Alert.alert('Sign out?', 'You can sign back in at any time.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Sign out', style: 'destructive', onPress: () => void signOut() },
          ])
        }
      />
      <Text style={[styles.version, { color: t.muted }]}>
        Version {Constants.expoConfig?.version ?? '1.0.0'}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  h1: { fontSize: 28, fontWeight: '900' },
  h2: { fontSize: 18, fontWeight: '900' },
  name: { fontSize: 20, fontWeight: '900' },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  code: { fontSize: 22, fontWeight: '900', letterSpacing: 2 },
  version: { textAlign: 'center', fontSize: 12 },
});
