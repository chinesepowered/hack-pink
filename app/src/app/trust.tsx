import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Hippo } from '../components/Hippo';
import { Button, Card, H, HIDE_DEV_ROUTE, P } from '../components/ui';
import { api } from '../lib/api';
import { C, F, R } from '../lib/theme';
import type { TrustReport } from '../lib/types';

export default function Trust() {
  const [report, setReport] = useState<TrustReport | null>(null);
  const [state, setState] = useState<'loading' | 'ok' | 'offline'>('loading');

  const check = () => {
    setState('loading');
    api
      .trust()
      .then((r) => (setReport(r), setState('ok')))
      .catch(() => setState('offline'));
  };
  useEffect(check, []);

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={st.wrap}>
      <View style={{ alignItems: 'center' }}>
        <Hippo size={120} mood="cool" />
        <H size={26} style={{ textAlign: 'center' }}>
          Don’t trust us. Check.
        </H>
        <P style={{ textAlign: 'center', marginTop: 6 }}>
          People tell Poo Peng where they’ll sleep at night and what they saw on their own block. So the AI runs through TrustedRouter’s hardware-attested gateway, and our server re-checks the proof every time you open this page.
        </P>
      </View>

      <Card style={{ marginTop: 16 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <H size={19}>Live gateway check</H>
          {state === 'loading' && <ActivityIndicator color={C.pink500} />}
        </View>
        {state === 'offline' && <P size={13}>Can’t reach the verifier right now (backend offline).</P>}
        {report?.checks.map((c) => (
          <View key={c.label} style={st.check}>
            <Text style={[st.tick, { backgroundColor: c.ok ? C.mintSoft : C.redSoft, color: c.ok ? '#1E8C6E' : C.red }]}>{c.ok ? '✓' : '✕'}</Text>
            <View style={{ flex: 1 }}>
              <P size={14} bold color={C.ink}>
                {c.label}
              </P>
              {!!c.detail && (
                <P size={12} style={{ fontFamily: c.detail.startsWith('sha256') ? 'Courier' : F.body }}>
                  {c.detail}
                </P>
              )}
            </View>
          </View>
        ))}
        {report && (
          <P size={11.5} color={C.inkFaint} style={{ marginTop: 10 }}>
            {report.gateway} · checked {new Date(report.checkedAt).toLocaleTimeString()}
          </P>
        )}
        <Button title="Check again" kind="soft" onPress={check} style={{ marginTop: 12 }} />
      </Card>

      {report && !(HIDE_DEV_ROUTE && !report.llm.privateRoute) && (
        <Card style={{ marginTop: 14, backgroundColor: report.llm.privateRoute ? C.mintSoft : C.amberSoft }}>
          <H size={17}>AI route right now</H>
          <P size={13.5} color={C.ink} style={{ marginTop: 4 }}>
            {report.llm.model} via {report.llm.provider}
          </P>
          <P size={13}>{report.llm.note}</P>
        </Card>
      )}

      <Card style={{ marginTop: 14 }}>
        <H size={17}>Never stored</H>
        {['What you type into Ask Poo Peng', 'Your GPS or exact address', 'Raw review text before names, addresses and plates are removed', 'Any account — there are no accounts'].map((t) => (
          <P key={t} size={13.5} color={C.ink} style={{ marginTop: 6 }}>
            ✕ {t}
          </P>
        ))}
        <H size={17} style={{ marginTop: 14 }}>
          Stored (anonymous)
        </H>
        {['Your 1–5 💩 rating and tags', 'The cleaned tip, after private screening', 'The neighborhood (never your block)', 'A salted hash of a random device ID, to stop spam'].map((t) => (
          <P key={t} size={13.5} color={C.ink} style={{ marginTop: 6 }}>
            ✓ {t}
          </P>
        ))}
      </Card>

      <Pressable onPress={() => WebBrowser.openBrowserAsync('https://trust.trustedrouter.com').catch(() => {})} style={{ marginTop: 16 }}>
        <P size={13} bold color={C.pink600} style={{ textAlign: 'center' }}>
          See TrustedRouter’s published releases ↗
        </P>
      </Pressable>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  wrap: { padding: 18, paddingBottom: 48, maxWidth: 520, width: '100%', alignSelf: 'center' },
  check: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginTop: 12 },
  tick: { width: 26, height: 26, borderRadius: 13, textAlign: 'center', lineHeight: 26, fontFamily: F.bodyHeavy, fontSize: 14, overflow: 'hidden' },
});
