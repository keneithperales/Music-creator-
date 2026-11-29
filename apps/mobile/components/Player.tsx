import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Image } from 'expo-image';
import { createContext, useContext, useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { Song } from '@music-creator/core';
import { colors } from '@/lib/theme';

const PlayerContext = createContext<(song: Song) => void>(() => {});
export const usePlay = () => useContext(PlayerContext);

const fmt = (s = 0) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** Mini player pinned above the tab bar, shared by every tab. */
export function PlayerProvider({ children }: { children: ReactNode }) {
  const player = useAudioPlayer();
  const status = useAudioPlayerStatus(player);
  const [song, setSong] = useState<Song | null>(null);

  const play = (s: Song) => {
    if (!s.audioUrl) return;
    if (s.id !== song?.id) player.replace({ uri: s.audioUrl });
    setSong(s);
    player.play();
  };

  return (
    <PlayerContext.Provider value={play}>
      <View style={{ flex: 1 }}>
        {children}
        {song && (
          <View
            style={{
              position: 'absolute',
              left: 8,
              right: 8,
              bottom: 92,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 10,
              padding: 10,
              borderRadius: 14,
              backgroundColor: colors.panel2,
              borderColor: colors.line,
              borderWidth: 1,
            }}>
            <Image source={song.coverUrl ? { uri: song.coverUrl } : undefined} style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: '#2a1650' }} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '600' }} numberOfLines={1}>{song.title}</Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {fmt(status.currentTime)} / {fmt(status.duration || song.durationSec)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={status.playing ? 'Pause' : 'Play'}
              onPress={() => (status.playing ? player.pause() : player.play())}
              style={{ backgroundColor: colors.accent, borderRadius: 999, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' }}>
              <Text style={{ color: '#fff', fontSize: 16 }}>{status.playing ? '❚❚' : '▶'}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </PlayerContext.Provider>
  );
}
