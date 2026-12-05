import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Hippo } from '../components/Hippo';
import { SHAPES } from '../components/SFMap';
import { Button, Card, Chip, H, P, tapFeedback } from '../components/ui';
import { api } from '../lib/api';
import { saveFit, store, useStore } from '../lib/store';
import { C, F, R } from '../lib/theme';

const PRIORITIES = [
  '🌙 Safe walking at night',
  '💩 Clean sidewalks',
  '🚗 No car break-ins',
  '🎉 Nightlife',
  '🍜 Food scene',
  '🌳 Parks & quiet',
  '👶 Family-friendly',
  '🚇 Easy transit',
  '💸 More affordable',
  '☀️ Less fog',
];
const WORK = ['FiDi', 'SoMa', 'Mission Bay', 'Mission', 'Remote'];
const WORK_ID: Record<string, string | null> = {
  FiDi: 'financial-district-south-beach',
  SoMa: 'south-of-market',
  'Mission Bay': 'mission-bay',
  Mission: 'mission',
  Remote: null,
};
const STEPS = ['Reading 41 neighborhoods…', 'Checking crime & poop receipts…', 'Weighing what you told me…', 'Picking your top 3…'];

export default function Ask() {
  const router = useRouter();
  const fit = useStore((s) => s.fit);
  const [priorities, setPriorities] = useState<string[]>([]);
  const [work, setWork] = useState<string>('SoMa');
  const [late, setLate] = useState(false);
  const [car, setCar] = useState(false);
  const [about, setAbout] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!busy) return;
    const t = setInterval(() => setStep((s) => Math.min(s + 1, STEPS.length - 1)), 1400);
    return () => clearInterval(t);
  }, [busy]);

  const toggle = (p: string) => setPriorities((xs) => (xs.includes(p) ? xs.filter((x) => x !== p) : xs.length >= 4 ? xs : [...xs, p]));

  const go = async () => {
    setBusy(true);
    setStep(0);
    setErr(null);
    try {
      const r = await api.ask({ about: about.trim(), priorities, workHood: WORK_ID[work] ?? null, lateNights: late, hasCar: car });
      await saveFit(r);
      tapFeedback('success');
      store.set({ lens: 'fit', selected: r.top[0]?.id ?? null });
      router.back();
    } catch (e: any) {
      setErr(e?.message === 'offline' ? 'Poo Peng is offline right now — the vibe match needs the backend.' : `Something went wrong: ${e?.message ?? e}`);
    } finally {
      setBusy(false);
    }
  };

  if (busy) {
    return (
      <View style={st.busy}>
        <Hippo size={150} mood="love" />
        <H size={22} style={{ textAlign: 'center', marginTop: 8 }}>
          {STEPS[step]}
        </H>
        <P style={{ textAlign: 'center', marginTop: 6 }}>Your answers stay out of our database.</P>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={st.wrap} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center' }}>
          <Hippo size={110} mood="love" />
          <H size={26} style={{ textAlign: 'center' }}>
            Find your SF match
          </H>
          <P style={{ textAlign: 'center', marginTop: 4 }}>Tell Poo Peng how you live. I’ll score all {SHAPES.hoods.length} neighborhoods for you.</P>
        </View>

        <Card style={{ marginTop: 16, backgroundColor: C.mintSoft }}>
          <P size={13} color="#1E6F59" bold>
            🔒 Private by design: what you type here goes only to the AI over our verified private route, is never written to our database, and the results live only on this phone.
          </P>
        </Card>

        <Text style={st.label}>What matters most? (up to 4)</Text>
        <View style={st.chips}>
          {PRIORITIES.map((p) => (
            <Chip key={p} label={p} on={priorities.includes(p)} onPress={() => toggle(p)} />
          ))}
        </View>

        <Text style={st.label}>Where do you work or study?</Text>
        <View style={st.chips}>
          {WORK.map((w) => (
            <Chip key={w} label={w} on={work === w} onPress={() => setWork(w)} />
          ))}
        </View>

        <Text style={st.label}>About your days</Text>
        <View style={st.chips}>
          <Chip label="🌃 I walk home late" on={late} onPress={() => setLate(!late)} />
          <Chip label="🚙 I have a car" on={car} onPress={() => setCar(!car)} />
        </View>

        <Text style={st.label}>Anything else? (optional)</Text>
        <TextInput
          value={about}
          onChangeText={setAbout}
          multiline
          maxLength={400}
          placeholder="e.g. moving alone from Austin, budget around $3k, I run every morning, love dumplings"
          placeholderTextColor={C.inkFaint}
          style={st.input}
        />

        {err && (
          <P size={13} color={C.red} style={{ marginTop: 10 }}>
            {err}
          </P>
        )}
        <Button title="Find my match" icon="💖" onPress={go} disabled={!priorities.length && !about.trim()} style={{ marginTop: 18 }} />
        {fit && (
          <Button
            title="Forget my vibe match"
            kind="ghost"
            onPress={async () => {
              await saveFit(null);
              router.back();
            }}
            style={{ marginTop: 6 }}
          />
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 18, paddingBottom: 48, maxWidth: 520, width: '100%', alignSelf: 'center' },
  label: { fontFamily: F.displaySemi, fontSize: 16, color: C.ink, marginTop: 18, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  input: { backgroundColor: C.white, borderRadius: R.md, borderWidth: 1.5, borderColor: C.line, minHeight: 90, padding: 12, fontFamily: F.body, fontSize: 14.5, color: C.ink, textAlignVertical: 'top' },
  busy: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: C.bg },
});
