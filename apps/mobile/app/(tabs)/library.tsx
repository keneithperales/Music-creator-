import { useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Button, Field, Muted, Panel, Screen, SongCard } from '@/components/ui';
import { removeSong, useLibrary } from '@/lib/store';

export default function LibraryScreen() {
  const { songs } = useLibrary();
  const [q, setQ] = useState('');
  const filtered = songs.filter((s) => `${s.title} ${s.style}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <Screen>
      <Field value={q} onChangeText={setQ} placeholder="Search by title or style" />
      {songs.length === 0 && (
        <Panel>
          <Muted>No songs yet. Write lyrics, then generate your first song in Create.</Muted>
        </Panel>
      )}
      {filtered.map((s) => (
        <SongCard
          key={s.id}
          song={s}
          actions={
            <>
              {s.audioUrl ? <Button small ghost title="Download" onPress={() => Linking.openURL(s.audioUrl!)} /> : null}
              <Button
                small
                ghost
                title="Delete"
                onPress={() =>
                  Alert.alert('Delete song?', s.title, [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => removeSong(s.id) },
                  ])
                }
              />
            </>
          }
        />
      ))}
    </Screen>
  );
}
