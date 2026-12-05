import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Animated as RNAnimated, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Hippo } from '../components/Hippo';
import { Legend, SFMap } from '../components/SFMap';
import { Button, Card, Chip, GradeBadge, H, P, PoopMeter, tapFeedback } from '../components/ui';
import { fmt, hoodKind, hoodName, hoodShort, moodFor, poopScore, ranked, scoreFor, times, windowLabel } from '../lib/scores';
import { HOOD_BLURB } from '../lib/hoods';
import { store, useStore } from '../lib/store';
import { C, F, LENS_META, R, shadow, type Lens } from '../lib/theme';

const LENSES: Lens[] = ['crime', 'poop', 'fit'];

export default function Home() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const lens = useStore((s) => s.lens);
  const selected = useStore((s) => s.selected);
  const city = useStore((s) => s.city);
  const live = useStore((s) => s.live);
  const fit = useStore((s) => s.fit);
  const mapW = Math.min(width, 520) - 32 - 20;

  const select = (id: string | null) => {
    if (id) tapFeedback();
    store.set({ selected: id });
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }} edges={['top']}>
      <ScrollView contentContainerStyle={st.scroll} showsVerticalScrollIndicator={false}>
        {/* header */}
        <View style={st.header}>
          <Hippo size={64} mood={lens === 'poop' ? 'stinky' : lens === 'fit' ? 'love' : 'happy'} />
          <View style={{ flex: 1 }}>
            <Text style={st.brand}>Poo Peng</Text>
            <P size={13}>SF neighborhood vibe check</P>
          </View>
          <Pressable onPress={() => router.push('/trust')} style={st.trustPill}>
            <Text style={st.trustText}>🛡️ Private</Text>
          </Pressable>
        </View>

        {/* lens switch */}
        <View style={st.lensRow}>
          {LENSES.map((l) => {
            const on = l === lens;
            return (
              <Pressable
                key={l}
                onPress={() => {
                  tapFeedback();
                  store.set({ lens: l });
                }}
                style={[st.lens, on && st.lensOn]}
              >
                <Text style={[st.lensText, on && { color: C.white }]}>
                  {LENS_META[l].emoji} {LENS_META[l].label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <View style={st.sourceRow}>
          <View style={[st.dot, { backgroundColor: live ? C.mint : C.inkFaint }]} />
          <P size={12}>
            {lens === 'fit'
              ? fit
                ? 'Your private vibe match · stored only on this phone'
                : 'Tell Poo Peng what you need — privately'
              : `${LENS_META[lens].blurb} · ${windowLabel(city)}${live ? ' · live' : ' · saved snapshot'}`}
          </P>
        </View>

        {/* map */}
        <Card style={{ padding: 10, marginTop: 10 }}>
          <SFMap lens={lens} width={mapW} selected={selected} onSelect={select} scoreOf={(id) => scoreFor(lens, city, fit, id)} />
          <Legend lens={lens} />
        </Card>

        {lens === 'fit' && !fit && <AskCta onPress={() => router.push('/ask')} />}
        {selected ? <Peek id={selected} /> : lens === 'fit' && fit ? <FitTop /> : <Leaderboards />}

        <View style={st.footer}>
          <P size={12} style={{ textAlign: 'center' }}>
            SF, last {city.window.days} days: {fmt(city.totals.crime)} incidents · {fmt(city.totals.waste)} poop reports 💩 · {fmt(city.totals.needles)} needle reports
          </P>
          <P size={11} color={C.inkFaint} style={{ textAlign: 'center', marginTop: 4 }}>
            Official data: SFPD incident reports & SF 311 via DataSF. Ratings are anonymous.
          </P>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function AskCta({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress}>
      <LinearGradient colors={['#FF9EC2', '#F2508F']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={st.cta}>
        <Hippo size={78} mood="love" />
        <View style={{ flex: 1 }}>
          <H size={19} color={C.white}>
            Find your SF match
          </H>
          <P size={13} color="#FFF0F6">
            Tell Poo Peng how you live. Your answers go through a verified private route and never touch our database.
          </P>
          <Text style={st.ctaGo}>Start →</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}

function Peek({ id }: { id: string }) {
  const router = useRouter();
  const city = useStore((s) => s.city);
  const fit = useStore((s) => s.fit);
  const h = city.hoods[id];
  const a = useRef(new RNAnimated.Value(0)).current;
  useEffect(() => {
    a.setValue(0);
    RNAnimated.spring(a, { toValue: 1, useNativeDriver: Platform.OS !== 'web', friction: 7, tension: 80 }).start();
  }, [id, a]);
  if (!h) return null;
  const ps = poopScore(city, id) ?? h.poop.score;
  const com = city.community?.[id];
  const fitScore = fit?.scores[id];
  const kind = hoodKind(id);
  return (
    <RNAnimated.View style={{ opacity: a, transform: [{ translateY: a.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }] }}>
      <Card style={{ marginTop: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Hippo size={70} mood={moodFor(city, id)} bob={false} />
          <View style={{ flex: 1 }}>
            <H size={22}>{hoodName(id)}</H>
            <P size={13} numberOfLines={2}>
              {HOOD_BLURB[id]}
            </P>
          </View>
        </View>
        <View style={st.peekRow}>
          <View style={st.peekTile}>
            <GradeBadge grade={h.crime.grade} size={40} />
            <P size={11.5} bold color={C.ink} style={{ marginTop: 6 }}>
              Crime · {times(h.crime.ratio)} city
            </P>
          </View>
          <View style={st.peekTile}>
            <PoopMeter score={ps} size={15} />
            <P size={11.5} bold color={C.ink} style={{ marginTop: 10 }}>
              Poop Factor{com?.n ? ` · ${com.n} ratings` : ''}
            </P>
          </View>
          <View style={st.peekTile}>
            <Text style={{ fontFamily: F.display, fontSize: 24, color: C.pink600 }}>{fitScore ? `${fitScore}/5` : '—'}</Text>
            <P size={11.5} bold color={C.ink} style={{ marginTop: 4 }}>
              For me
            </P>
          </View>
        </View>
        <P size={13} color={C.ink} style={{ marginTop: 12 }}>
          {kind === 'park' ? '🌳 Mostly park — few residents. ' : ''}
          {fmt(h.crime.total)} incidents · {fmt(h.crime.violent)} violent · 🚗 {fmt(h.crime.carBreakIns)} car break-ins · 💩 {fmt(h.poop.waste)} poop reports in {city.window.days} days
        </P>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Button title="See the receipts" onPress={() => router.push(`/hood/${id}`)} style={{ flex: 1.4 }} />
          <Button title="Rate it" icon="💩" kind="soft" onPress={() => router.push(`/rate/${id}`)} style={{ flex: 1 }} />
        </View>
      </Card>
    </RNAnimated.View>
  );
}

function Leaderboards() {
  const city = useStore((s) => s.city);
  const lens = useStore((s) => s.lens);
  const by = lens === 'poop' ? 'poop' : 'crime';
  const best = ranked(city, by, 'asc').slice(0, 5);
  const worst = ranked(city, by, 'desc').slice(0, 5);
  const go = (id: string) => store.set({ selected: id });
  return (
    <Card style={{ marginTop: 14 }}>
      <P size={13} bold color={C.inkSoft}>
        👆 Tap any neighborhood for its numbers
      </P>
      <Text style={st.boardTitle}>{by === 'poop' ? '✨ Cleanest sidewalks' : '😌 Calmest right now'}</Text>
      <View style={st.chips}>
        {best.map((b) => (
          <Chip key={b.id} label={`${hoodShort(b.id)} · ${times(b.r)}`} onPress={() => go(b.id)} small />
        ))}
      </View>
      <Text style={st.boardTitle}>{by === 'poop' ? '💩 Watch your step' : '🚨 Most incidents'}</Text>
      <View style={st.chips}>
        {worst.map((b) => (
          <Chip key={b.id} label={`${hoodShort(b.id)} · ${times(b.r)}`} onPress={() => go(b.id)} small />
        ))}
      </View>
      <P size={11.5} color={C.inkFaint} style={{ marginTop: 10 }}>
        × = compared with the city median, per resident and per km², so big neighborhoods aren’t punished for being big.
      </P>
    </Card>
  );
}

function FitTop() {
  const router = useRouter();
  const fit = useStore((s) => s.fit)!;
  return (
    <Card style={{ marginTop: 14 }}>
      <H size={19}>💖 Your top matches</H>
      <P size={13} style={{ marginTop: 4 }}>
        {fit.summary}
      </P>
      {fit.top.map((t, i) => (
        <Pressable key={t.id} onPress={() => store.set({ selected: t.id })} style={st.fitRow}>
          <Text style={st.fitRank}>{i + 1}</Text>
          <View style={{ flex: 1 }}>
            <P size={15} bold color={C.ink}>
              {hoodName(t.id)}
            </P>
            <P size={13}>{t.why}</P>
          </View>
        </Pressable>
      ))}
      <Button title="Redo my vibe match" kind="soft" onPress={() => router.push('/ask')} style={{ marginTop: 12 }} />
    </Card>
  );
}

const st = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40, maxWidth: 520, width: '100%', alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  brand: { fontFamily: F.display, fontSize: 32, color: C.pink600, letterSpacing: -0.5 },
  trustPill: { backgroundColor: C.mintSoft, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 7 },
  trustText: { fontFamily: F.bodyHeavy, fontSize: 12.5, color: '#1E6F59' },
  lensRow: { flexDirection: 'row', backgroundColor: C.pink100, borderRadius: R.pill, padding: 4, marginTop: 14 },
  lens: { flex: 1, borderRadius: R.pill, paddingVertical: 10, alignItems: 'center' },
  lensOn: { backgroundColor: C.pink500, ...shadow },
  lensText: { fontFamily: F.bodyHeavy, fontSize: 13.5, color: C.pink700 },
  sourceRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  cta: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: R.lg, padding: 14, marginTop: 14 },
  ctaGo: { fontFamily: F.bodyHeavy, color: C.white, fontSize: 14, marginTop: 6 },
  peekRow: { flexDirection: 'row', gap: 8, marginTop: 14 },
  peekTile: { flex: 1, backgroundColor: C.bg, borderRadius: R.md, paddingVertical: 12, alignItems: 'center' },
  boardTitle: { fontFamily: F.displaySemi, fontSize: 16, color: C.ink, marginTop: 14, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  fitRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', marginTop: 12, backgroundColor: C.bg, borderRadius: R.md, padding: 12 },
  fitRank: { fontFamily: F.display, fontSize: 22, color: C.pink500, width: 22, textAlign: 'center' },
  footer: { marginTop: 22, paddingHorizontal: 10 },
});
