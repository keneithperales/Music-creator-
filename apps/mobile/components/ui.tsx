import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import type { Song } from '@music-creator/core';
import { colors } from '@/lib/theme';
import { usePlay } from './Player';

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.screen} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.panel, style]}>{children}</View>;
}

export const Step = ({ children }: { children: ReactNode }) => <Text style={styles.step}>{children}</Text>;
export const Label = ({ children }: { children: ReactNode }) => <Text style={styles.label}>{children}</Text>;
export const Muted = ({ children }: { children: ReactNode }) => <Text style={styles.muted}>{children}</Text>;
export const Title = ({ children }: { children: ReactNode }) => <Text style={styles.title}>{children}</Text>;

export function Tip({ children }: { children: ReactNode }) {
  return (
    <View style={styles.tip}>
      <Text style={styles.muted}>💡 {children}</Text>
    </View>
  );
}

export function ErrorText({ children }: { children: ReactNode }) {
  return <Text style={{ color: colors.danger, marginTop: 8 }}>{children}</Text>;
}

export function Field(props: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={colors.muted}
      {...props}
      style={[styles.input, props.multiline && { minHeight: 140, textAlignVertical: 'top', fontFamily: 'SpaceMono' }, props.style]}
    />
  );
}

export function Button({
  title,
  onPress,
  ghost,
  small,
  busy,
  disabled,
}: {
  title: string;
  onPress: () => void;
  ghost?: boolean;
  small?: boolean;
  busy?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.btn,
        ghost && styles.btnGhost,
        small && styles.btnSmall,
        (pressed || disabled) && { opacity: 0.6 },
      ]}>
      {busy ? <ActivityIndicator color="#fff" /> : <Text style={[styles.btnText, small && { fontSize: 13 }]}>{title}</Text>}
    </Pressable>
  );
}

export function Chips({ options, value, onChange }: { options: readonly string[]; value: string; onChange: (v: string) => void }) {
  return (
    <View style={styles.chips}>
      {options.map((o) => (
        <Pressable key={o} onPress={() => onChange(value === o ? '' : o)} style={[styles.chip, value === o && styles.chipOn]}>
          <Text style={{ color: colors.text, fontSize: 13 }}>{o}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export const Row = ({ children }: { children: ReactNode }) => <View style={styles.row}>{children}</View>;

export function Cover({ uri, size }: { uri?: string; size?: number }) {
  return (
    <Image
      source={uri ? { uri } : undefined}
      style={[styles.cover, size ? { width: size, height: size } : null]}
      contentFit="cover"
    />
  );
}

export function SongCard({ song, actions }: { song: Song; actions?: ReactNode }) {
  const play = usePlay();
  const busy = song.status === 'queued' || song.status === 'generating';
  return (
    <Panel style={{ flexDirection: 'row', gap: 12 }}>
      <Cover uri={song.coverUrl} size={84} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>{song.title}</Text>
        <Muted>{song.style}</Muted>
        <Text style={{ color: song.status === 'ready' ? colors.ok : song.status === 'failed' ? colors.danger : colors.accent2, fontSize: 12 }}>
          {busy ? 'Generating…' : song.derivation ?? song.status}
        </Text>
        {song.error ? <ErrorText>{song.error}</ErrorText> : null}
        <Row>
          {song.status === 'ready' && <Button small title="▶ Play" onPress={() => play(song)} />}
          {actions}
        </Row>
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, paddingBottom: 140, gap: 16 },
  panel: { backgroundColor: colors.panel, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 16 },
  step: { color: colors.accent2, fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  label: { color: colors.muted, fontSize: 13, marginTop: 12, marginBottom: 6 },
  muted: { color: colors.muted, fontSize: 13 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  tip: { borderLeftColor: colors.accent2, borderLeftWidth: 3, backgroundColor: colors.panel2, borderRadius: 8, padding: 10, marginTop: 12 },
  input: { backgroundColor: colors.panel2, color: colors.text, borderColor: colors.line, borderWidth: 1, borderRadius: 10, padding: 12, fontSize: 15 },
  btn: { backgroundColor: colors.accent, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center' },
  btnGhost: { backgroundColor: colors.panel2, borderColor: colors.line, borderWidth: 1 },
  btnSmall: { paddingVertical: 6, paddingHorizontal: 10 },
  btnText: { color: '#fff', fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderColor: colors.line, borderWidth: 1, backgroundColor: colors.panel2, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 },
  chipOn: { borderColor: colors.accent, backgroundColor: '#3b1d5e' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginTop: 8 },
  cover: { width: '100%', aspectRatio: 1, borderRadius: 10, backgroundColor: '#2a1650' },
});
