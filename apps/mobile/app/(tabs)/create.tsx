import Slider from '@react-native-community/slider';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { GENRES, MOODS, buildStylePrompt, type Song } from '@music-creator/core';
import { Button, Chips, ErrorText, Field, Label, Panel, Row, Screen, SongCard, Step, Tip } from '@/components/ui';
import { api } from '@/lib/api';
import { patchSong, startSong, useLibrary } from '@/lib/store';
import { colors } from '@/lib/theme';

const VOCALS = ['female', 'male', 'duet', 'none'] as const;
type Vocals = (typeof VOCALS)[number];

export default function CreateScreen() {
  const { drafts, songs } = useLibrary();
  const { draft: draftId } = useLocalSearchParams<{ draft?: string }>();
  const [title, setTitle] = useState('');
  const [lyrics, setLyrics] = useState('');
  const [genre, setGenre] = useState('');
  const [mood, setMood] = useState('');
  const [vocals, setVocals] = useState<Vocals>('female');
  const [bpm, setBpm] = useState(110);
  const [extra, setExtra] = useState('');
  const [makeCover, setMakeCover] = useState(true);
  const [error, setError] = useState('');
  const [loadedDraft, setLoadedDraft] = useState<string | undefined>();

  // Load the draft sent from the Write tab whenever a new one arrives.
  // Adjusting state during render (not in an effect) per React's guidance.
  if (draftId && draftId !== loadedDraft) {
    const d = drafts.find((x) => x.id === draftId);
    if (d) {
      setLoadedDraft(draftId);
      setTitle(d.title);
      setLyrics(d.body);
      setGenre(d.genre);
      setMood(d.mood);
    }
  }

  const instrumental = vocals === 'none';
  const style = buildStylePrompt({ genre, mood, vocals, bpm, extra });

  async function generate(parent?: { song: Song; mode: 'extend' | 'cover' }) {
    setError('');
    if (!style) return setError('Pick at least a genre or describe the sound.');
    if (!instrumental && !lyrics.trim() && !parent) return setError('Add lyrics or choose no vocals.');
    let coverUrl: string | undefined;
    if (makeCover && !parent) {
      coverUrl = (await api.cover({ prompt: `${title} ${style}`, title: title || 'Untitled', style }).catch(() => null))?.url;
    }
    const base = parent?.song;
    void startSong(
      {
        title: base ? `${base.title} (${parent.mode === 'extend' ? 'Extended' : 'Cover'})` : title,
        lyrics: base?.lyrics ?? lyrics,
        style: parent?.mode === 'cover' ? style : base?.style ?? style,
        instrumental: base?.instrumental ?? instrumental,
        parent: base?.providerJobId ? { providerJobId: base.providerJobId, mode: parent!.mode } : undefined,
      },
      { coverUrl: coverUrl ?? base?.coverUrl, parentSongId: base?.id, derivation: parent?.mode },
    );
  }

  return (
    <Screen>
      <Panel>
        <Step>1 · The sound</Step>
        <Label>Genre</Label>
        <Chips options={GENRES} value={genre} onChange={setGenre} />
        <Label>Mood</Label>
        <Chips options={MOODS} value={mood} onChange={setMood} />
        <Label>Vocals</Label>
        <Chips options={VOCALS} value={vocals} onChange={(v) => setVocals((v || 'female') as Vocals)} />
        <Label>Tempo: {bpm} BPM</Label>
        <Slider minimumValue={60} maximumValue={180} step={1} value={bpm} onValueChange={setBpm} minimumTrackTintColor={colors.accent} />
        <Label>Anything else?</Label>
        <Field value={extra} onChangeText={setExtra} placeholder="warm piano, 80s drums, big chorus" />
        <Tip>Style: {style || '…'}</Tip>
      </Panel>

      <Panel>
        <Step>2 · The words</Step>
        <Field value={title} onChangeText={setTitle} placeholder="Song title" />
        <Label>Lyrics {instrumental ? '(ignored for instrumentals)' : ''}</Label>
        <Field multiline value={lyrics} onChangeText={setLyrics} placeholder={'[Verse 1]\n...\n\n[Chorus]\n...'} />
        <Row>
          <Switch value={makeCover} onValueChange={setMakeCover} trackColor={{ true: colors.accent }} />
          <Label>Generate cover art too</Label>
        </Row>
        <View style={{ marginTop: 8 }}>
          <Button title="🎵 Generate song" onPress={() => generate()} />
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </Panel>

      {songs.slice(0, 5).map((s) => (
        <SongCard
          key={s.id}
          song={s}
          actions={
            s.status === 'ready' && (
              <>
                <Button small ghost title="Extend" onPress={() => generate({ song: s, mode: 'extend' })} />
                <Button small ghost title="Cover" onPress={() => generate({ song: s, mode: 'cover' })} />
                <Button
                  small
                  ghost
                  title="New art"
                  onPress={async () => {
                    const c = await api.cover({ prompt: `${s.title} ${s.style} ${Date.now()}`, title: s.title });
                    patchSong(s.id, { coverUrl: c.url });
                  }}
                />
              </>
            )
          }
        />
      ))}
    </Screen>
  );
}
