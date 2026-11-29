import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { COVER_STYLES, GENRES, type Album } from '@music-creator/core';
import { usePlay } from '@/components/Player';
import { Button, Chips, Cover, ErrorText, Field, Label, Muted, Panel, Row, Screen, Step, Tip, Title } from '@/components/ui';
import { api } from '@/lib/api';
import { now, removeAlbum, saveAlbum, uid, useLibrary } from '@/lib/store';
import { colors } from '@/lib/theme';

export default function AlbumsScreen() {
  const { albums, songs } = useLibrary();
  const play = usePlay();
  const [idea, setIdea] = useState('');
  const [genre, setGenre] = useState('');
  const [coverStyle, setCoverStyle] = useState<string>(COVER_STYLES[0]);
  const [draft, setDraft] = useState<Album | null>(null);
  const [tip, setTip] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ready = songs.filter((s) => s.status === 'ready');

  async function pitch() {
    setBusy(true);
    setError('');
    try {
      const res = await api.lyrics({ action: 'album-concept', idea, genre });
      const title = res.title ?? 'Untitled Album';
      const cover = await api.cover({ prompt: `${title} ${res.concept ?? idea} ${res.style ?? ''}`, title, style: coverStyle });
      setDraft({ id: uid(), title, concept: res.concept ?? idea, coverUrl: cover.url, songIds: [], createdAt: now() });
      setTip(res.tracklist?.length ? `Suggested tracks: ${res.tracklist.join(' · ')}` : res.tip ?? '');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <Panel>
        <Step>1 · Concept</Step>
        <Field multiline style={{ minHeight: 80, fontFamily: undefined }} value={idea} onChangeText={setIdea} placeholder="e.g. A breakup album that ends on a hopeful note" />
        <Label>Genre</Label>
        <Chips options={GENRES} value={genre} onChange={setGenre} />
        <Label>Cover style</Label>
        <Chips options={COVER_STYLES} value={coverStyle} onChange={(v) => setCoverStyle(v || COVER_STYLES[0])} />
        <View style={{ marginTop: 16 }}>
          <Button title="✨ Pitch me an album" busy={busy} onPress={pitch} />
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
      </Panel>

      {draft && (
        <Panel>
          <Cover uri={draft.coverUrl} />
          <Label>Title</Label>
          <Field value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} />
          <Label>Concept</Label>
          <Field multiline style={{ minHeight: 70, fontFamily: undefined }} value={draft.concept} onChangeText={(concept) => setDraft({ ...draft, concept })} />
          {tip ? <Tip>{tip}</Tip> : null}
          <Label>Add songs</Label>
          {ready.length === 0 ? <Muted>Generate songs first in Create.</Muted> : null}
          <Row>
            {ready.map((s) => {
              const on = draft.songIds.includes(s.id);
              return (
                <Button
                  key={s.id}
                  small
                  ghost={!on}
                  title={s.title}
                  onPress={() => setDraft({ ...draft, songIds: on ? draft.songIds.filter((x) => x !== s.id) : [...draft.songIds, s.id] })}
                />
              );
            })}
          </Row>
          <Row>
            <Button
              ghost
              title="New cover"
              onPress={async () => {
                const c = await api.cover({ prompt: `${draft.title} ${draft.concept} ${Date.now()}`, title: draft.title, style: coverStyle });
                setDraft({ ...draft, coverUrl: c.url });
              }}
            />
            <Button title="Save album" onPress={() => { saveAlbum(draft); setDraft(null); }} />
          </Row>
        </Panel>
      )}

      {albums.map((a) => (
        <Panel key={a.id}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Cover uri={a.coverUrl} size={96} />
            <View style={{ flex: 1, gap: 4 }}>
              <Title>{a.title}</Title>
              <Muted>{a.concept}</Muted>
            </View>
          </View>
          {a.songIds.map((id, i) => {
            const s = songs.find((x) => x.id === id);
            if (!s) return null;
            return (
              <Text key={id} style={{ color: colors.text, paddingVertical: 6 }} onPress={() => play({ ...s, coverUrl: s.coverUrl ?? a.coverUrl })}>
                {i + 1}. ▶ {s.title}
              </Text>
            );
          })}
          <Row>
            <Button small ghost title="Edit" onPress={() => setDraft(a)} />
            <Button
              small
              ghost
              title="Delete"
              onPress={() =>
                Alert.alert('Delete album?', a.title, [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: () => removeAlbum(a.id) },
                ])
              }
            />
          </Row>
        </Panel>
      ))}
    </Screen>
  );
}
