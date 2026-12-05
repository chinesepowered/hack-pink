import { useEffect } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

export type HippoMood = 'happy' | 'love' | 'worried' | 'stinky' | 'shocked' | 'cool' | 'sleepy';

const BODY = '#E89BB9';
const SHADE = '#D7829F';
const MUZZLE = '#F7C6D8';
const EAR_IN = '#FF8DB6';
const INK = '#3D1428';
const BLUSH = '#FF6FA5';
const NOSTRIL = '#C9668C';

/** Poo Peng — an original, very round pink pygmy hippo. */
export function Hippo({ size = 120, mood = 'happy', bob = true }: { size?: number; mood?: HippoMood; bob?: boolean }) {
  const y = useSharedValue(0);
  useEffect(() => {
    if (!bob) return;
    y.value = withRepeat(
      withSequence(withTiming(-size * 0.035, { duration: 900, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.quad) })),
      -1,
      false,
    );
  }, [bob, size, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }] }));

  return (
    <Animated.View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        {/* ground shadow */}
        <Ellipse cx={100} cy={188} rx={56} ry={7} fill="#D63A78" opacity={0.12} />
        {/* back legs */}
        <Rect x={42} y={150} width={32} height={34} rx={15} fill={SHADE} />
        <Rect x={126} y={150} width={32} height={34} rx={15} fill={SHADE} />
        {/* body */}
        <Ellipse cx={100} cy={138} rx={66} ry={48} fill={BODY} />
        <Ellipse cx={100} cy={152} rx={40} ry={26} fill={MUZZLE} opacity={0.55} />
        {/* front feet */}
        <Rect x={64} y={160} width={28} height={27} rx={13} fill={BODY} />
        <Rect x={108} y={160} width={28} height={27} rx={13} fill={BODY} />
        {[70, 78, 86, 114, 122, 130].map((x) => (
          <Ellipse key={x} cx={x} cy={184} rx={3.2} ry={2.2} fill={MUZZLE} />
        ))}
        {/* ears */}
        <G transform="rotate(-22 54 40)">
          <Ellipse cx={54} cy={40} rx={14} ry={11} fill={BODY} />
          <Ellipse cx={54} cy={41} rx={8} ry={6} fill={EAR_IN} />
        </G>
        <G transform="rotate(22 146 40)">
          <Ellipse cx={146} cy={40} rx={14} ry={11} fill={BODY} />
          <Ellipse cx={146} cy={41} rx={8} ry={6} fill={EAR_IN} />
        </G>
        {/* head */}
        <Ellipse cx={100} cy={82} rx={61} ry={51} fill={BODY} />
        {/* wet shine */}
        <G transform="rotate(-24 74 46)">
          <Ellipse cx={74} cy={46} rx={16} ry={6.5} fill="#FFFFFF" opacity={0.5} />
        </G>
        <Ellipse cx={97} cy={37} rx={5} ry={3} fill="#FFFFFF" opacity={0.5} />
        {/* muzzle */}
        <Ellipse cx={100} cy={105} rx={50} ry={32} fill={MUZZLE} />
        <Ellipse cx={84} cy={96} rx={5.5} ry={3.6} fill={NOSTRIL} />
        <Ellipse cx={116} cy={96} rx={5.5} ry={3.6} fill={NOSTRIL} />
        {/* cheeks */}
        <Ellipse cx={50} cy={93} rx={11} ry={7} fill={BLUSH} opacity={mood === 'stinky' ? 0.25 : 0.55} />
        <Ellipse cx={150} cy={93} rx={11} ry={7} fill={BLUSH} opacity={mood === 'stinky' ? 0.25 : 0.55} />
        <Eyes mood={mood} />
        <Mouth mood={mood} />
        <Extras mood={mood} />
      </Svg>
    </Animated.View>
  );
}

function Eyes({ mood }: { mood: HippoMood }) {
  if (mood === 'love') {
    const heart = (cx: number) => `M${cx} ${74} C${cx - 13} ${64} ${cx - 7} ${54} ${cx} ${62} C${cx + 7} ${54} ${cx + 13} ${64} ${cx} ${74} Z`;
    return (
      <G>
        <Path d={heart(72)} fill="#F2508F" />
        <Path d={heart(128)} fill="#F2508F" />
      </G>
    );
  }
  if (mood === 'stinky') {
    return (
      <G stroke={INK} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" fill="none">
        <Path d="M64 62 L76 68 L64 74" />
        <Path d="M136 62 L124 68 L136 74" />
      </G>
    );
  }
  if (mood === 'sleepy') {
    return (
      <G stroke={INK} strokeWidth={4} strokeLinecap="round" fill="none">
        <Path d="M63 69 Q72 76 81 69" />
        <Path d="M119 69 Q128 76 137 69" />
      </G>
    );
  }
  if (mood === 'cool') {
    return (
      <G>
        <Path d="M52 60 H148" stroke={INK} strokeWidth={4} strokeLinecap="round" />
        <Rect x={54} y={58} width={38} height={22} rx={10} fill={INK} />
        <Rect x={108} y={58} width={38} height={22} rx={10} fill={INK} />
        <Rect x={60} y={62} width={12} height={5} rx={2.5} fill="#FFFFFF" opacity={0.6} />
        <Rect x={114} y={62} width={12} height={5} rx={2.5} fill="#FFFFFF" opacity={0.6} />
      </G>
    );
  }
  if (mood === 'shocked') {
    return (
      <G>
        <Circle cx={72} cy={66} r={12} fill="#FFFFFF" />
        <Circle cx={128} cy={66} r={12} fill="#FFFFFF" />
        <Circle cx={72} cy={67} r={5.5} fill={INK} />
        <Circle cx={128} cy={67} r={5.5} fill={INK} />
      </G>
    );
  }
  return (
    <G>
      {mood === 'worried' && (
        <G stroke={INK} strokeWidth={3.5} strokeLinecap="round">
          <Path d="M62 52 L80 47" />
          <Path d="M138 52 L120 47" />
        </G>
      )}
      <Circle cx={72} cy={68} r={8.5} fill={INK} />
      <Circle cx={128} cy={68} r={8.5} fill={INK} />
      <Circle cx={75} cy={65} r={3} fill="#FFFFFF" />
      <Circle cx={131} cy={65} r={3} fill="#FFFFFF" />
      <Circle cx={69.5} cy={71} r={1.4} fill="#FFFFFF" />
      <Circle cx={125.5} cy={71} r={1.4} fill="#FFFFFF" />
    </G>
  );
}

function Mouth({ mood }: { mood: HippoMood }) {
  switch (mood) {
    case 'happy':
    case 'love':
    case 'cool':
      return (
        <G>
          <Path d="M85 114 Q100 133 115 114 Z" fill="#7A1E45" />
          <Ellipse cx={100} cy={123} rx={7} ry={4} fill="#FF8DB6" />
        </G>
      );
    case 'worried':
      return <Path d="M86 122 Q93 116 100 122 Q107 128 114 122" stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none" />;
    case 'stinky':
      return <Path d="M84 122 L92 116 L100 122 L108 116 L116 122" stroke={INK} strokeWidth={3.5} strokeLinecap="round" strokeLinejoin="round" fill="none" />;
    case 'shocked':
      return <Ellipse cx={100} cy={121} rx={8} ry={10} fill="#7A1E45" />;
    case 'sleepy':
      return <Path d="M92 120 Q100 125 108 120" stroke={INK} strokeWidth={3.5} strokeLinecap="round" fill="none" />;
  }
}

function Extras({ mood }: { mood: HippoMood }) {
  if (mood === 'worried') {
    return <Path d="M160 52 C154 62 154 68 160 70 C166 68 166 62 160 52 Z" fill="#9FD8F5" />;
  }
  if (mood === 'stinky') {
    return (
      <G stroke="#8DBA3E" strokeWidth={3.5} strokeLinecap="round" fill="none" opacity={0.9}>
        <Path d="M30 120 Q24 110 30 100 Q36 90 30 80" />
        <Path d="M170 120 Q176 110 170 100 Q164 90 170 80" />
        <Path d="M18 104 Q13 96 18 88" />
      </G>
    );
  }
  if (mood === 'love') {
    return <Path d="M166 34 C160 28 152 36 166 46 C180 36 172 28 166 34 Z" fill="#FF74A8" />;
  }
  if (mood === 'sleepy') {
    return (
      <G fill={INK} opacity={0.6}>
        <Path d="M152 30 H164 L152 42 H164" stroke={INK} strokeWidth={2.5} fill="none" strokeLinejoin="round" />
        <Path d="M168 18 H176 L168 26 H176" stroke={INK} strokeWidth={2} fill="none" strokeLinejoin="round" />
      </G>
    );
  }
  return null;
}
