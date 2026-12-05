import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Hippo } from '../../components/Hippo';
import { Bar, Button, Card, Chip, GradeBadge, H, P, PoopMeter, PrivacyReceipt, Stat } from '../../components/ui';
import { api } from '../../lib/api';
import { HOOD_BLURB } from '../../lib/hoods';
import { fmt, hoodKind, hoodName, hoodShort, moodFor, poopScore, times, windowLabel } from '../../lib/scores';
import { useStore } from '../../lib/store';
import { C, F, R, SCALES } from '../../lib/theme';
import type { HoodDetail } from '../../lib/types';

const open = (url: string) => WebBrowser.openBrowserAsync(url).catch(() => {});
const ago = (iso?: string) => {
  if (!iso) return '';
  const d = (Date.now() - new Date(iso).getTime()) / 86400e3;
  if (d < 1) return 'today';
  if (d < 31) return `${Math.round(d)}d ago`;
  if (d < 365) return `${Math.round(d / 30)}mo ago`;
  return `${Math.round(d / 365)}y ago`;
};
const RELATION: Record<string, string> = { live: 'lives here', lived: 'used to live here', visit: 'visits often', passing: 'passing through' };

export default function HoodScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const city = useStore((s) => s.city);
  const rated = useStore((s) => s.rated);
  const [detail, setDetail] = useState<HoodDetail | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'offline'>('loading');

  useEffect(() => {
    let alive = true;
    setState('loading');
    api
      .hood(id)
      .then((d) => alive && (setDetail(d), setState('ok')))
      .catch(() => alive && setState('offline'));
    return () => {
      alive = false;
    };
  }, [id, rated[id]]);

  const h = city.hoods[id];
  if (!h) return null;
  const c = h.crime;
  const ps = poopScore(city, id) ?? h.poop.score;
  const maxGroup = Math.max(c.violent, c.property, c.drugs, c.disorder, 1);
  const park = hoodKind(id) === 'park';

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={[C.pink200, C.bg]} style={st.hero}>
          <SafeAreaView edges={['top']}>
            <View style={st.wrap}>
              <Pressable onPress={() => router.back()} style={st.back} accessibilityLabel="Back">
                <Text style={st.backText}>‹</Text>
              </Pressable>
              <View style={{ alignItems: 'center' }}>
                <Hippo size={132} mood={moodFor(city, id)} />
                <H size={30} style={{ textAlign: 'center', marginTop: 4 }}>
                  {hoodName(id)}
                </H>
                <P size={14} style={{ textAlign: 'center', marginTop: 4, maxWidth: 320 }}>
                  {HOOD_BLURB[id]}
                </P>
                <View style={st.heroRow}>
                  <GradeBadge grade={c.grade} size={46} />
                  <View style={{ alignItems: 'center' }}>
                    <PoopMeter score={ps} size={20} />
                    <P size={11.5} bold color={C.inkSoft}>
                      Poop Factor
                    </P>
                  </View>
                </View>
              </View>
            </View>
          </SafeAreaView>
        </LinearGradient>

        <View style={st.wrap}>
          {/* CRIME */}
          <Card style={st.card}>
            <H size={20}>🚨 Crime stats</H>
            <P size={13}>Official SFPD incident reports · {windowLabel(city)}</P>
            <View style={st.stats}>
              <Stat big={fmt(c.total)} label="incidents" />
              <Stat big={fmt(c.violent)} label="violent" tone="amber" />
              <Stat big={fmt(c.carBreakIns)} label="car break-ins" tone="poo" />
            </View>
            <View style={st.callout}>
              <Text style={st.calloutBig}>{times(c.ratio)}</Text>
              <P size={13} color={C.ink} style={{ flex: 1 }}>
                the city median, adjusted for {park ? 'its size (it’s mostly park)' : 'how many people live here and how big it is'}.
              </P>
            </View>
            <Bar label="Violent (assault, robbery, weapons…)" value={c.violent} max={maxGroup} color={SCALES.crime[4]} />
            <Bar label="Property (theft, burglary, car theft…)" value={c.property} max={maxGroup} color={SCALES.crime[3]} />
            <Bar label="Drug offenses" value={c.drugs} max={maxGroup} color={SCALES.crime[2]} />
            <Bar label="Disorderly conduct" value={c.disorder} max={maxGroup} color={SCALES.crime[1]} />
            <View style={st.facts}>
              <P size={13} color={C.ink}>
                🌙 {Math.round(c.nightShare * 100)}% happen between 8pm and 6am
              </P>
              {c.trendPct != null && (
                <P size={13} color={C.ink}>
                  {c.trendPct > 0 ? '📈' : '📉'} {c.trendPct > 0 ? '+' : ''}
                  {c.trendPct}% vs the same 90 days last year
                </P>
              )}
            </View>
            <P size={11.5} color={C.inkFaint} style={{ marginTop: 8 }}>
              Drug-offense counts also reflect where police focus enforcement. Car break-ins are under-reported citywide.
            </P>
          </Card>

          {/* POOP FACTOR */}
          <Card style={st.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <H size={20}>💩 Poop Factor</H>
              <PoopMeter score={ps} size={17} />
            </View>
            <P size={13}>Would people recommend it, sketch- and poop-wise? Official 311 reports + neighbor ratings.</P>
            <View style={st.stats}>
              <Stat big={fmt(h.poop.waste)} label="poop reports" tone="poo" />
              <Stat big={fmt(h.poop.needles)} label="needle reports" tone="amber" />
              <Stat big={times(h.poop.ratio)} label="vs city median" />
            </View>
            <View style={st.community}>
              {detail?.ratings.n ? (
                <>
                  <P size={14} bold color={C.ink}>
                    Neighbors say {detail.ratings.avg?.toFixed(1)} / 5 💩 · {detail.ratings.n} rating{detail.ratings.n === 1 ? '' : 's'}
                  </P>
                  {detail.ratings.recent.slice(0, 4).map((r, i) => (
                    <View key={i} style={st.review}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <PoopMeter score={r.score} size={12} />
                        <P size={11.5} color={C.inkFaint}>
                          {RELATION[r.relation] ?? 'neighbor'} · {ago(r.at)}
                        </P>
                      </View>
                      {!!r.note && (
                        <P size={13} color={C.ink} style={{ marginTop: 4 }}>
                          “{r.note}”
                        </P>
                      )}
                      {r.tags.length > 0 && (
                        <View style={[st.chips, { marginTop: 6 }]}>
                          {r.tags.map((t) => (
                            <Chip key={t} label={t} small />
                          ))}
                        </View>
                      )}
                    </View>
                  ))}
                </>
              ) : (
                <P size={13} color={C.ink}>
                  {state === 'loading' ? 'Loading neighbor ratings…' : 'No neighbor ratings yet. Know this place? Be the first.'}
                </P>
              )}
            </View>
            <Button
              title={rated[id] ? `You rated ${hoodShort(id)} ${rated[id]}💩 · rate again` : `Rate ${hoodShort(id)}`}
              icon="💩"
              kind="soft"
              onPress={() => router.push(`/rate/${id}`)}
              style={{ marginTop: 12 }}
            />
          </Card>

          {/* AI TAKE */}
          <Card style={st.card}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Hippo size={46} mood="cool" bob={false} />
              <H size={20}>Poo Peng’s take</H>
            </View>
            {state === 'loading' && <Loading text="Poo Peng is reading the receipts…" />}
            {state === 'offline' && <P size={13}>Offline: Poo Peng’s take needs the backend.</P>}
            {detail?.take && (
              <>
                <P size={14.5} color={C.ink} style={{ marginTop: 8 }}>
                  {detail.take.text}
                </P>
                <PrivacyReceipt r={detail.take.receipt} onPress={() => router.push('/trust')} />
              </>
            )}
          </Card>

          {/* LOCALS */}
          <Card style={st.card}>
            <H size={20}>🗣️ What locals say</H>
            <P size={12} color={C.inkFaint}>
              Reddit threads, found live with context.dev
            </P>
            {state === 'loading' && <Loading text="Searching Reddit…" />}
            {detail?.locals.slice(0, 6).map((p) => (
              <Pressable key={p.url} onPress={() => open(p.url)} style={st.post}>
                <P size={14} bold color={C.ink} numberOfLines={2}>
                  {p.title}
                </P>
                <P size={12} color={C.inkSoft}>
                  r/{p.subreddit}{p.score ? ` · ▲ ${fmt(p.score)}` : ''} · 💬 {fmt(p.comments)} {p.postedAt ? `· ${ago(p.postedAt)}` : ''}
                </P>
              </Pressable>
            ))}
            {state === 'ok' && !detail?.locals.length && <P size={13}>No recent threads found.</P>}
          </Card>

          {/* SPOTS */}
          <Card style={[st.card, { paddingRight: 0 }]}>
            <H size={20}>✨ Good stuff here</H>
            <P size={12} color={C.inkFaint}>
              Top-rated spots from Google Maps, via context.dev
            </P>
            {state === 'loading' && <Loading text="Finding the good stuff…" />}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 16, marginTop: 10 }}>
              {detail?.spots.slice(0, 10).map((p) => (
                <Pressable key={p.url} onPress={() => open(p.url)} style={st.spot}>
                  {p.image ? <Image source={{ uri: p.image }} style={st.spotImg} contentFit="cover" transition={200} /> : <View style={[st.spotImg, { backgroundColor: C.pink100 }]} />}
                  <View style={{ padding: 10 }}>
                    <P size={13.5} bold color={C.ink} numberOfLines={1}>
                      {p.name}
                    </P>
                    <P size={12} numberOfLines={1}>
                      ⭐ {p.rating ?? '–'} ({fmt(p.reviews)}) {p.category ? `· ${p.category}` : ''}
                    </P>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </Card>

          {/* NEWS */}
          {!!detail?.news.length && (
            <Card style={st.card}>
              <H size={20}>📰 Recent news</H>
              <P size={12} color={C.inkFaint}>
                via context.dev News
              </P>
              {detail.news.slice(0, 5).map((n) => (
                <Pressable key={n.url} onPress={() => open(n.url)} style={st.post}>
                  <P size={14} bold color={C.ink} numberOfLines={2}>
                    {n.title}
                  </P>
                  <P size={12}>
                    {n.source ?? ''} {n.publishedAt ? `· ${ago(n.publishedAt)}` : ''}
                  </P>
                </Pressable>
              ))}
            </Card>
          )}

          <P size={11} color={C.inkFaint} style={{ textAlign: 'center', marginTop: 18 }}>
            {city.sources.crime}
            {'\n'}
            {city.sources.poop}
          </P>
        </View>
      </ScrollView>
    </View>
  );
}

function Loading({ text }: { text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
      <ActivityIndicator color={C.pink500} />
      <P size={13}>{text}</P>
    </View>
  );
}

const st = StyleSheet.create({
  hero: { paddingBottom: 18 },
  wrap: { paddingHorizontal: 16, maxWidth: 520, width: '100%', alignSelf: 'center' },
  back: { position: 'absolute', left: 16, top: 6, width: 40, height: 40, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.85)', alignItems: 'center', justifyContent: 'center', zIndex: 2 },
  backText: { fontSize: 30, color: C.pink700, marginTop: -4, fontFamily: F.bodyBold },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 12, backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: R.pill, paddingHorizontal: 18, paddingVertical: 8 },
  card: { marginTop: 14 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
  callout: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.blush, borderRadius: R.md, padding: 12, marginVertical: 12 },
  calloutBig: { fontFamily: F.display, fontSize: 28, color: C.pink600 },
  facts: { gap: 4, marginTop: 8 },
  community: { backgroundColor: C.bg, borderRadius: R.md, padding: 12, marginTop: 12 },
  review: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 8, marginTop: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  post: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line },
  spot: { width: 168, borderRadius: R.md, backgroundColor: C.bg, overflow: 'hidden' },
  spotImg: { width: 168, height: 100 },
});
