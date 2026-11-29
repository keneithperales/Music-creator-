import { useState } from 'react';
import { Text, View } from 'react-native';
import { Button, ErrorText, Field, Label, Muted, Panel, Row, Screen, Step, Tip, Title } from '@/components/ui';
import { accountsEnabled, sendCode, signOut, useSession, verifyCode } from '@/lib/account';
import { store, useLibrary, useSyncStatus } from '@/lib/store';
import { colors } from '@/lib/theme';

const SYNC_TEXT = { off: 'Not syncing', syncing: 'Syncing…', synced: 'Up to date', error: 'Sync paused, retrying' } as const;
const SYNC_COLOR = { off: colors.muted, syncing: colors.accent2, synced: colors.ok, error: colors.danger } as const;

export default function AccountScreen() {
  const { session, ready } = useSession();
  const sync = useSyncStatus();
  const lib = useLibrary();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const count = lib.drafts.length + lib.songs.length + lib.albums.length;

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  if (!accountsEnabled) {
    return (
      <Screen>
        <Panel>
          <Muted>Accounts aren&apos;t set up in this build yet. Everything is saved on this device.</Muted>
        </Panel>
      </Screen>
    );
  }
  if (!ready) return <Screen>{null}</Screen>;

  if (session) {
    return (
      <Screen>
        <Panel>
          <Step>Signed in</Step>
          <Title>{session.user.email}</Title>
          <Row>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: SYNC_COLOR[sync.state] }} />
            <Text style={{ color: colors.text }}>{SYNC_TEXT[sync.state]}</Text>
          </Row>
          {sync.error ? <ErrorText>{sync.error}</ErrorText> : null}
          <Muted>
            {lib.drafts.length} drafts · {lib.songs.length} songs · {lib.albums.length} albums
          </Muted>
          <Row>
            <Button ghost title="Sync now" busy={busy} onPress={() => run(() => store.syncNow())} />
            <Button ghost title="Sign out" disabled={busy} onPress={() => run(signOut)} />
          </Row>
          <Tip>Signing out removes the library from this device ({count} {count === 1 ? 'item' : 'items'}). It stays in your account.</Tip>
        </Panel>
      </Screen>
    );
  }

  return (
    <Screen>
      <Panel>
        <Step>Sign in</Step>
        <Muted>Save your songs to an account and pick up on any device. No password needed.</Muted>
        {step === 'email' ? (
          <>
            <Label>Email</Label>
            <Field
              value={email}
              onChangeText={setEmail}
              placeholder="you@example.com"
              keyboardType="email-address"
              autoCapitalize="none"
              autoComplete="email"
              textContentType="emailAddress"
            />
            <View style={{ marginTop: 12 }}>
              <Button
                title="Email me a code"
                busy={busy}
                disabled={!email.includes('@')}
                onPress={() =>
                  run(async () => {
                    await sendCode(email.trim());
                    setStep('code');
                  })
                }
              />
            </View>
          </>
        ) : (
          <>
            <Label>Enter the 6-digit code sent to {email}</Label>
            <Field
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              keyboardType="number-pad"
              autoComplete="one-time-code"
              textContentType="oneTimeCode"
              style={{ letterSpacing: 6, fontSize: 22 }}
            />
            <Row>
              <Button title="Sign in" busy={busy} disabled={code.length < 6} onPress={() => run(() => verifyCode(email.trim(), code))} />
              <Button ghost title="Use another email" onPress={() => { setStep('email'); setCode(''); }} />
            </Row>
          </>
        )}
        {error ? <ErrorText>{error}</ErrorText> : null}
        {count > 0 ? <Tip>What you&apos;ve made on this device will be added to your account.</Tip> : null}
      </Panel>
    </Screen>
  );
}
