import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Hippo, type HippoMood } from '../../components/Hippo';
import { Button, Card, Chip, H, P, PrivacyReceipt, tapFeedback } from '../../components/ui';
import { api } from '../../lib/api';
import { hoodName } from '../../lib/scores';
import { markRated, refreshCity, useStore } from '../../lib/store';
import { C, F, R } from '../../lib/theme';
import type { Receipt } from '../../lib/types';

const LEVELS: { n: number; label: string; mood: HippoMood }[] = [
  { n: 1, label: 'Clean & chill — would recommend', mood: 'love' },
  { n: 2, label: 'Mostly fine', mood: 'happy' },
  { n: 3, label: 'Mixed bag', mood: 'sleepy' },
  { n: 4, label: 'Pretty sketchy', mood: 'worried' },
  { n: 5, label: 'Watch your step', mood: 'stinky' },
];
const RELATIONS = [
  { k: 'live', label: '🏠 I live here' },
  { k: 'lived', label: '📦 Used to live here' },
  { k: 'visit', label: '🚶 Visit often' },
  { k: 'passing', label: '👀 Passing through' },
];
const TAGS = ['Felt safe at night', 'Car got broken into', 'Open drug use', 'Poop on the sidewalk', 'Needles', 'Lots of trash', 'Loud at night', 'Great food', 'Friendly neighbors', 'Good transit'];

type Result = { cleaned: string; removed: string[]; held: boolean; reason?: string; receipt: Receipt };

export default function Rate() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const deviceId = useStore((s) => s.deviceId);
  const [score, setScore] = useState<number | null>(null);
  const [relation, setRelation] = useState('visit');
  const [tags, setTags] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const mood = score ? LEVELS[score - 1].mood : 'happy';
  const toggle = (t: string) => setTags((xs) => (xs.includes(t) ? xs.filter((x) => x !== t) : [...xs, t]));

  const submit = async () => {
    if (!score || !deviceId) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api.rate({ hoodId: id, score, tags, relation, note: note.trim(), deviceId });
      setResult(r);
      tapFeedback('success');
      await markRated(id, score);
      refreshCity();
    } catch (e: any) {
      setErr(e?.message === 'offline' ? 'Poo Peng is offline right now — ratings need the backend.' : `Couldn’t post: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <ScrollView contentContainerStyle={st.wrap}>
        <View style={{ alignItems: 'center' }}>
          <Hippo size={130} mood={result.held ? 'worried' : 'love'} />
          <H size={26} style={{ textAlign: 'center' }}>
            {result.held ? 'Held for a quick check' : 'Posted anonymously!'}
          </H>
          <P style={{ textAlign: 'center', marginTop: 6 }}>
            {result.held ? result.reason ?? 'Your note looked like it described people rather than what happened.' : `Thanks for helping newcomers figure out ${hoodName(id)}.`}
          </P>
        </View>
        <Card style={{ marginTop: 18 }}>
          <P size={13} bold color={C.ink}>
            What Poo Peng did privately before saving
          </P>
          <P size={13} style={{ marginTop: 6 }}>
            {result.removed.length ? `Removed: ${result.removed.join(', ')}` : 'Nothing personal to remove 👍'}
          </P>
          {!!result.cleaned && (
            <P size={14} color={C.ink} style={{ marginTop: 8 }}>
              Saved note: “{result.cleaned}”
            </P>
          )}
          <PrivacyReceipt r={result.receipt} onPress={() => router.push('/trust')} />
        </Card>
        <Button title="Done" onPress={() => router.back()} style={{ marginTop: 18 }} />
      </ScrollView>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          <Hippo size={118} mood={mood} />
          <H size={24} style={{ textAlign: 'center' }}>
            Poop Factor: {hoodName(id)}
          </H>
          <P style={{ textAlign: 'center', marginTop: 4 }}>Would you recommend living here, sketch- and poop-wise?</P>
        </View>

        <View style={{ gap: 8, marginTop: 16 }}>
          {LEVELS.map((l) => {
            const on = score === l.n;
            return (
              <Pressable
                key={l.n}
                onPress={() => {
                  tapFeedback(l.n >= 4 ? 'medium' : 'light');
                  setScore(l.n);
                }}
                style={[st.level, on && st.levelOn]}
              >
                <Text style={{ fontSize: 16, width: 122, letterSpacing: -1 }}>{'💩'.repeat(l.n)}</Text>
                <Text style={[st.levelText, on && { color: C.white }]}>{l.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={st.label}>You…</Text>
        <View style={st.chips}>
          {RELATIONS.map((r) => (
            <Chip key={r.k} label={r.label} on={relation === r.k} onPress={() => setRelation(r.k)} />
          ))}
        </View>

        <Text style={st.label}>What stood out? (optional)</Text>
        <View style={st.chips}>
          {TAGS.map((t) => (
            <Chip key={t} label={t} on={tags.includes(t)} onPress={() => toggle(t)} small />
          ))}
        </View>

        <Text style={st.label}>Tip for newcomers (optional)</Text>
        <TextInput
          value={note}
          onChangeText={setNote}
          maxLength={280}
          multiline
          placeholder="What should someone moving here know? Describe what happens, not who’s there."
          placeholderTextColor={C.inkFaint}
          style={st.input}
        />
        <P size={11.5} color={C.inkFaint} style={{ marginTop: 6 }}>
          🔒 No account. Before anything is saved, Poo Peng privately removes names, addresses and plates, and screens out notes that profile people.
        </P>

        {err && (
          <P size={13} color={C.red} style={{ marginTop: 10 }}>
            {err}
          </P>
        )}
        {busy ? (
          <View style={st.busy}>
            <ActivityIndicator color={C.pink500} />
            <P size={13}>Cleaning your note privately…</P>
          </View>
        ) : (
          <Button title="Post anonymously" onPress={submit} disabled={!score} style={{ marginTop: 16 }} />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 18, paddingBottom: 48, maxWidth: 520, width: '100%', alignSelf: 'center' },
  level: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderRadius: R.md, paddingVertical: 12, paddingHorizontal: 14, borderWidth: 1.5, borderColor: C.line },
  levelOn: { backgroundColor: C.pink500, borderColor: C.pink500 },
  levelText: { fontFamily: F.bodyBold, fontSize: 14.5, color: C.ink, flex: 1 },
  label: { fontFamily: F.displaySemi, fontSize: 16, color: C.ink, marginTop: 18, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { backgroundColor: C.white, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, minHeight: 96, padding: 12, fontFamily: F.body, fontSize: 14.5, color: C.ink, textAlignVertical: 'top' },
  busy: { flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center', marginTop: 18 },
});
