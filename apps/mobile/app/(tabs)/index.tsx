import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import {
  GENRES,
  MOODS,
  STRUCTURES,
  lyricsStats,
  type LyricsAction,
  type LyricsAssistResponse,
  type LyricsDraft,
} from '@music-creator/core';
import { Button, Chips, ErrorText, Field, Label, Muted, Panel, Row, Screen, Step, Tip } from '@/components/ui';
import { api } from '@/lib/api';
import { now, saveDraft, uid, useLibrary } from '@/lib/store';
import { colors } from '@/lib/theme';

const blank = (): LyricsDraft => ({
  id: uid(),
  title: '',
  body: '',
  genre: '',
  mood: '',
  style: '',
  createdAt: now(),
  updatedAt: now(),
  history: [],
});

export default function WriteScreen() {
  const { drafts } = useLibrary();
  const [draft, setDraft] = useState<LyricsDraft>(blank);
  const [idea, setIdea] = useState('');
  const [structure, setStructure] = useState('Radio hit');
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState<LyricsAction | null>(null);
  const [result, setResult] = useState<LyricsAssistResponse | null>(null);
  const [error, setError] = useState('');
  const stats = useMemo(() => lyricsStats(draft.body), [draft.body]);
  const set = (patch: Partial<LyricsDraft>) => setDraft((d) => ({ ...d, ...patch }));

  async function run(action: LyricsAction) {
    setBusy(action);
    setError('');
    try {
      const res = await api.lyrics({
        action,
        idea,
        genre: draft.genre,
        mood: draft.mood,
        structure: STRUCTURES[structure],
        lyrics: draft.body,
        word,
      });
      setResult(res);
      if (res.lyrics && (action === 'write' || action === 'polish')) {
        set({ body: res.lyrics, title: draft.title || res.title || '', style: res.style ?? draft.style });
      } else if (res.lyrics && action === 'continue') {
        set({ body: `${draft.body.trimEnd()}\n\n${res.lyrics}` });
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Screen>
      <Panel>
        <Step>1 · Your idea</Step>
        <Field multiline style={{ minHeight: 80, fontFamily: undefined }} value={idea} onChangeText={setIdea} placeholder="e.g. A summer love that ended when she moved away" />
        <Label>Genre</Label>
        <Chips options={GENRES} value={draft.genre} onChange={(genre) => set({ genre })} />
        <Label>Mood</Label>
        <Chips options={MOODS} value={draft.mood} onChange={(mood) => set({ mood })} />
        <Label>Structure</Label>
        <Chips options={Object.keys(STRUCTURES)} value={structure} onChange={(s) => setStructure(s || 'Radio hit')} />
        <View style={{ marginTop: 16 }}>
          <Button title="✨ Write my song" busy={busy === 'write'} disabled={!!busy} onPress={() => run('write')} />
        </View>
        {error ? <ErrorText>{error}</ErrorText> : null}
        {result?.tip ? <Tip>{result.tip}</Tip> : null}
      </Panel>

      <Panel>
        <Step>2 · Lyrics</Step>
        <Field value={draft.title} onChangeText={(title) => set({ title })} placeholder="Song title" />
        <Label>Use [Verse], [Chorus], [Bridge] tags</Label>
        <Field multiline value={draft.body} onChangeText={(body) => set({ body })} placeholder={'[Verse 1]\n...\n\n[Chorus]\n...'} />
        <Muted>
          {stats.sections} sections · {stats.lines} lines · ~{Math.floor(stats.estimatedSeconds / 60)}:
          {String(stats.estimatedSeconds % 60).padStart(2, '0')} sung
        </Muted>
        <Row>
          <Button small ghost title="Add section" disabled={!!busy || !draft.body} busy={busy === 'continue'} onPress={() => run('continue')} />
          <Button small ghost title="Polish" disabled={!!busy || !draft.body} busy={busy === 'polish'} onPress={() => run('polish')} />
          <Button small ghost title="Titles" disabled={!!busy || !draft.body} busy={busy === 'title'} onPress={() => run('title')} />
        </Row>
        <Label>Find rhymes</Label>
        <Row>
          <View style={{ flex: 1 }}>
            <Field value={word} onChangeText={setWord} placeholder="A word" />
          </View>
          <Button small ghost title="Rhymes" disabled={!!busy || !word} busy={busy === 'rhymes'} onPress={() => run('rhymes')} />
        </Row>
        {result?.options ? (
          <>
            <Row>
              {result.options.map((o) => (
                <Pressable key={o} onPress={() => Clipboard.setStringAsync(o)} style={{ backgroundColor: colors.panel2, borderRadius: 999, paddingVertical: 6, paddingHorizontal: 12 }}>
                  <Text style={{ color: colors.text, fontSize: 13 }}>{o}</Text>
                </Pressable>
              ))}
            </Row>
            <Muted>Tap an option to copy it.</Muted>
          </>
        ) : null}
        <Row>
          <Button ghost title="Save draft" disabled={!draft.body.trim()} onPress={() => saveDraft(draft)} />
          <Button
            title="Make it a song →"
            disabled={!draft.body.trim()}
            onPress={() => {
              saveDraft(draft);
              router.push({ pathname: '/create', params: { draft: draft.id } });
            }}
          />
        </Row>
      </Panel>

      {drafts.length > 0 && (
        <Panel>
          <Step>Your drafts</Step>
          <Chips options={drafts.map((d) => d.title || 'Untitled')} value={draft.title} onChange={(t) => {
            const d = drafts.find((x) => (x.title || 'Untitled') === t);
            if (d) setDraft(d);
          }} />
        </Panel>
      )}
    </Screen>
  );
}
