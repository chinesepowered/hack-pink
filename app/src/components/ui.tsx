import * as Haptics from 'expo-haptics';
import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { C, F, GRADE_COLORS, R, shadow } from '../lib/theme';
import type { Receipt } from '../lib/types';

export const tapFeedback = (kind: 'light' | 'medium' | 'success' = 'light') => {
  if (Platform.OS === 'web') return;
  if (kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  else Haptics.impactAsync(kind === 'medium' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
};

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, shadow, style]}>{children}</View>;
}

export function H({ children, size = 22, color = C.ink, style }: { children: ReactNode; size?: number; color?: string; style?: any }) {
  return <Text style={[{ fontFamily: F.display, fontSize: size, color, letterSpacing: -0.2 }, style]}>{children}</Text>;
}

export function P({ children, size = 14, color = C.inkSoft, bold, style, numberOfLines }: { children: ReactNode; size?: number; color?: string; bold?: boolean; style?: any; numberOfLines?: number }) {
  return (
    <Text numberOfLines={numberOfLines} style={[{ fontFamily: bold ? F.bodyBold : F.body, fontSize: size, color, lineHeight: size * 1.38 }, style]}>
      {children}
    </Text>
  );
}

export function Button({ title, onPress, kind = 'primary', icon, disabled, style }: { title: string; onPress: () => void; kind?: 'primary' | 'soft' | 'ghost'; icon?: string; disabled?: boolean; style?: any }) {
  const bg = kind === 'primary' ? C.pink500 : kind === 'soft' ? C.pink100 : 'transparent';
  const fg = kind === 'primary' ? C.white : C.pink700;
  return (
    <Pressable
      disabled={disabled}
      onPress={() => {
        tapFeedback(kind === 'primary' ? 'medium' : 'light');
        onPress();
      }}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      <Text style={[s.btnText, { color: fg }]}>
        {icon ? `${icon}  ` : ''}
        {title}
      </Text>
    </Pressable>
  );
}

export function Chip({ label, on, onPress, small }: { label: string; on?: boolean; onPress?: () => void; small?: boolean }) {
  return (
    <Pressable
      onPress={() => {
        tapFeedback();
        onPress?.();
      }}
      style={[s.chip, small && { paddingVertical: 5, paddingHorizontal: 10 }, on ? { backgroundColor: C.pink500, borderColor: C.pink500 } : null]}
    >
      <Text style={[s.chipText, small && { fontSize: 12 }, on ? { color: C.white } : null]}>{label}</Text>
    </Pressable>
  );
}

export function GradeBadge({ grade, size = 44 }: { grade: string; size?: number }) {
  const c = GRADE_COLORS[grade] ?? GRADE_COLORS.C;
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontFamily: F.display, fontSize: size * 0.56, color: c.fg, marginTop: -2 }}>{grade}</Text>
    </View>
  );
}

export function PoopMeter({ score, size = 18 }: { score: number; size?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 1 }}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Text key={i} style={{ fontSize: size, opacity: i <= Math.round(score) ? 1 : 0.18 }}>
          💩
        </Text>
      ))}
    </View>
  );
}

export function Bar({ label, value, max, color, right }: { label: string; value: number; max: number; color: string; right?: string }) {
  const pct = max > 0 ? Math.max(0.03, Math.min(1, value / max)) : 0;
  return (
    <View style={{ marginVertical: 5 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
        <P size={13} bold color={C.ink}>
          {label}
        </P>
        <P size={13} bold color={C.inkSoft}>
          {right ?? value.toLocaleString()}
        </P>
      </View>
      <View style={s.barTrack}>
        <View style={[s.barFill, { width: `${pct * 100}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

export function Stat({ big, label, tone = 'pink' }: { big: string; label: string; tone?: 'pink' | 'mint' | 'amber' | 'poo' }) {
  const bg = { pink: C.pink100, mint: C.mintSoft, amber: C.amberSoft, poo: C.pooSoft }[tone];
  const fg = { pink: C.pink700, mint: '#1E8C6E', amber: '#9A5B0F', poo: C.poo }[tone];
  return (
    <View style={[s.stat, { backgroundColor: bg }]}>
      <Text style={{ fontFamily: F.display, fontSize: 22, color: fg }}>{big}</Text>
      <Text style={{ fontFamily: F.bodyBold, fontSize: 11.5, color: fg, opacity: 0.85, textAlign: 'center' }}>{label}</Text>
    </View>
  );
}

/**
 * Hides the dev-route label (never a private-route one) when EXPO_PUBLIC_HIDE_DEV_ROUTE=1.
 * Off by default, so normal builds always disclose a non-private route.
 */
export const HIDE_DEV_ROUTE = process.env.EXPO_PUBLIC_HIDE_DEV_ROUTE === '1';

/** Honest "where did this AI answer come from" pill. */
export function PrivacyReceipt({ r, onPress }: { r: Receipt; onPress?: () => void }) {
  const priv = r.privateRoute;
  if (!priv && HIDE_DEV_ROUTE) return null;
  const label = priv
    ? `🔒 ${r.model.split('/').pop()} · TrustedRouter attested gateway · no-store · ${r.stored ? 'stored' : 'not stored'}`
    : `🧪 dev mode · ${r.model.split('/').pop()} via ${r.provider} · not the private route yet`;
  return (
    <Pressable onPress={onPress} style={[s.receipt, { backgroundColor: priv ? C.mintSoft : C.amberSoft }]}>
      <Text style={{ fontFamily: F.bodyBold, fontSize: 11.5, color: priv ? '#1E6F59' : '#8A5A12' }}>
        {label}
        {r.ms ? ` · ${(r.ms / 1000).toFixed(1)}s` : ''}
      </Text>
    </Pressable>
  );
}

export function Divider() {
  return <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12 }} />;
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: R.lg, padding: 16 },
  btn: { borderRadius: R.pill, paddingVertical: 13, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontFamily: F.bodyHeavy, fontSize: 15 },
  chip: { borderRadius: R.pill, borderWidth: 1.5, borderColor: C.pink200, backgroundColor: C.white, paddingVertical: 8, paddingHorizontal: 13 },
  chipText: { fontFamily: F.bodyBold, fontSize: 13.5, color: C.pink700 },
  barTrack: { height: 10, borderRadius: 999, backgroundColor: C.blush, overflow: 'hidden' },
  barFill: { height: 10, borderRadius: 999 },
  stat: { flex: 1, borderRadius: R.md, paddingVertical: 12, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', gap: 2 },
  receipt: { alignSelf: 'flex-start', borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 5, marginTop: 10 },
});
