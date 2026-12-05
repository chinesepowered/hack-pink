import shapesJson from '@/assets/data/sf-shapes.json';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { G, Path, Text } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';
import { C, F, SCALES, type Lens } from '../lib/theme';
import type { Shapes } from '../lib/types';

export const SHAPES = shapesJson as unknown as Shapes;
const [VX, VY, VW, VH] = SHAPES.viewBox;

/** Parse "M x y L x y ... Z" paths into rings once, for exact tap hit-testing. */
const RINGS: Record<string, number[][][]> = Object.fromEntries(
  SHAPES.hoods.map((h) => [
    h.id,
    h.path
      .split('M')
      .filter(Boolean)
      .map((seg) =>
        seg
          .replace('Z', '')
          .split('L')
          .map((p) => p.trim().split(' ').map(Number)),
      ),
  ]),
);

function inside(x: number, y: number, rings: number[][][]) {
  let hit = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
    }
  }
  return hit;
}

/** West→east sweep order for the "lighting up" animation. */
const SWEEP = [...SHAPES.hoods].sort((a, b) => a.label[0] - b.label[0]).map((h) => h.id);

const FONT = 25;

export function SFMap({
  lens,
  scoreOf,
  selected,
  onSelect,
  width,
}: {
  lens: Lens;
  scoreOf: (id: string) => number | null;
  selected: string | null;
  onSelect: (id: string | null) => void;
  width: number;
}) {
  const height = (width * VH) / VW;
  const u = width / VW;
  const k = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const [zoomed, setZoomed] = useState(false);

  // light-up sweep whenever the lens changes
  const [revealed, setRevealed] = useState(SHAPES.hoods.length);
  useEffect(() => {
    setRevealed(0);
    let n = 0;
    const id = setInterval(() => {
      n += 3;
      setRevealed(Math.min(n, SWEEP.length));
      if (n >= SWEEP.length) clearInterval(id);
    }, 28);
    return () => clearInterval(id);
  }, [lens]);
  const order = useMemo(() => Object.fromEntries(SWEEP.map((id, i) => [id, i])), []);

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      const next = Math.min(Math.max(k.value * e.scaleChange, 1), 5);
      const f = next / k.value;
      tx.value = Math.min(0, Math.max(width - width * next, e.focalX - (e.focalX - tx.value) * f));
      ty.value = Math.min(0, Math.max(height - height * next, e.focalY - (e.focalY - ty.value) * f));
      k.value = next;
    },
    onDeactivate: () => {
      'worklet';
      scheduleOnRN(setZoomed, k.value > 1.2);
    },
  });
  const pan = usePanGesture({
    minDistance: 8,
    onUpdate: (e) => {
      'worklet';
      tx.value = Math.min(0, Math.max(width - width * k.value, tx.value + e.changeX));
      ty.value = Math.min(0, Math.max(height - height * k.value, ty.value + e.changeY));
    },
  });
  const tap = useTapGesture({
    runOnJS: true,
    onActivate: (e) => {
      const cx = (e.x - tx.value) / k.value / u + VX;
      const cy = (e.y - ty.value) / k.value / u + VY;
      const h = SHAPES.hoods.find((s) => {
        const [x0, y0, x1, y1] = s.bbox;
        return cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1 && inside(cx, cy, RINGS[s.id]);
      });
      onSelect(h ? h.id : null);
    },
  });
  const gesture = useSimultaneousGestures(pinch, pan, tap);

  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.value }, { translateY: ty.value }, { scale: k.value }],
  }));

  const reset = () => {
    k.value = withTiming(1);
    tx.value = withTiming(0);
    ty.value = withTiming(0);
    setZoomed(false);
  };

  const scale = SCALES[lens];
  const sel = selected ? SHAPES.hoods.find((h) => h.id === selected) : null;

  return (
    <View style={{ width, height, overflow: 'hidden', borderRadius: 22 }}>
      <GestureDetector gesture={gesture}>
        <View style={{ width, height }}>
          <Animated.View style={[{ width, height, transformOrigin: 'top left' }, contentStyle]}>
            <Svg width={width} height={height} viewBox={`${VX} ${VY} ${VW} ${VH}`}>
              <G>
                {SHAPES.hoods.map((h) => {
                  const s = scoreOf(h.id);
                  const lit = order[h.id] < revealed;
                  const fill = !lit ? '#FBE3EC' : s ? scale[s - 1] : '#F3E6EC';
                  return (
                    <Path
                      key={h.id}
                      d={h.path}
                      fill={fill}
                      stroke="#FFFFFF"
                      strokeWidth={3.5}
                      strokeLinejoin="round"
                      opacity={selected && selected !== h.id ? 0.72 : 1}
                    />
                  );
                })}
              </G>
              {sel && <Path d={sel.path} fill="none" stroke={C.ink} strokeWidth={6} strokeLinejoin="round" />}
              {SHAPES.hoods.map((h) => {
                const room = (h.bbox[2] - h.bbox[0]) * 0.9;
                const fitSize = Math.min(FONT, room / (h.short.length * 0.56));
                const show = fitSize >= 15 || zoomed || h.id === selected;
                if (!show) return null;
                const size = h.id === selected ? Math.max(fitSize, FONT) * 1.1 : zoomed ? Math.max(fitSize, 15) : fitSize;
                const s = scoreOf(h.id);
                const dark = (s ?? 0) >= 4 && order[h.id] < revealed;
                return (
                  <Text
                    key={h.id}
                    x={h.label[0]}
                    y={h.label[1] + size * 0.35}
                    fontSize={size}
                    fontFamily={F.bodyHeavy}
                    fontWeight="800"
                    textAnchor="middle"
                    fill={dark ? '#FFFFFF' : C.ink}
                    opacity={0.9}
                  >
                    {h.short}
                  </Text>
                );
              })}
            </Svg>
          </Animated.View>
        </View>
      </GestureDetector>
      {zoomed && (
        <Pressable onPress={reset} style={styles.reset} accessibilityLabel="Reset zoom">
          <RNText style={styles.resetText}>⤺ whole city</RNText>
        </Pressable>
      )}
    </View>
  );
}

export function Legend({ lens }: { lens: Lens }) {
  const scale = SCALES[lens];
  const labels: Record<Lens, [string, string]> = {
    crime: ['calm', 'a lot'],
    poop: ['clean', 'watch your step'],
    fit: ['meh', 'perfect'],
  };
  return (
    <View style={styles.legend}>
      <RNText style={styles.legendText}>{labels[lens][0]}</RNText>
      <View style={styles.swatches}>
        {scale.map((c) => (
          <View key={c} style={[styles.swatch, { backgroundColor: c }]} />
        ))}
      </View>
      <RNText style={styles.legendText}>{labels[lens][1]}</RNText>
    </View>
  );
}

const styles = StyleSheet.create({
  reset: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  resetText: { fontFamily: F.bodyBold, color: C.pink700, fontSize: 13 },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 10 },
  legendText: { fontFamily: F.bodyBold, color: C.inkSoft, fontSize: 12 },
  swatches: { flexDirection: 'row', borderRadius: 999, overflow: 'hidden' },
  swatch: { width: 26, height: 12 },
});
