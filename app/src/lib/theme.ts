import { Platform } from 'react-native';

export const C = {
  bg: '#FFF4F8',
  card: '#FFFFFF',
  blush: '#FFE6EF',
  pink100: '#FFE0EC',
  pink200: '#FFC2D9',
  pink300: '#FF9EC2',
  pink400: '#FF74A8',
  pink500: '#F2508F',
  pink600: '#D63A78',
  pink700: '#A82B5D',
  berry: '#7A1E45',
  ink: '#3D1428',
  inkSoft: '#7D5468',
  inkFaint: '#B38FA2',
  line: '#F6D5E3',
  mint: '#43B99A',
  mintSoft: '#DDF5EC',
  amber: '#E9A23B',
  amberSoft: '#FFF1D9',
  red: '#E0475B',
  redSoft: '#FFE3E7',
  white: '#FFFFFF',
  poo: '#8A5A3B',
  pooSoft: '#F5E6DA',
};

/** 1 = calm/clean/good-fit … 5 = a lot. Index 0 is the color for score 1. */
export const SCALES = {
  crime: ['#FFEAF2', '#FFC8DD', '#FF98C0', '#F05C98', '#B8215F'],
  poop: ['#FFF3EA', '#F4D5BC', '#DDAA83', '#AE7550', '#6E4429'],
  fit: ['#F6EEF3', '#F8D2E5', '#F5A3CB', '#EC6AAA', '#C9287A'],
} as const;

export type Lens = keyof typeof SCALES;

export const LENS_META: Record<Lens, { label: string; emoji: string; legend: [string, string]; blurb: string }> = {
  crime: { label: 'Crime', emoji: '🚨', legend: ['calm', 'a lot'], blurb: 'SFPD incidents, last 90 days' },
  poop: { label: 'Poop Factor', emoji: '💩', legend: ['clean', 'watch your step'], blurb: '311 poop & needle reports + your ratings' },
  fit: { label: 'For me', emoji: '💖', legend: ['meh', 'perfect'], blurb: 'Your private vibe match' },
};

export const GRADE_COLORS: Record<string, { bg: string; fg: string }> = {
  A: { bg: '#DDF5EC', fg: '#1E8C6E' },
  B: { bg: '#E9F6DA', fg: '#4F8A1F' },
  C: { bg: '#FFF1D9', fg: '#B9761B' },
  D: { bg: '#FFE3D6', fg: '#C25424' },
  F: { bg: '#FFE0E6', fg: '#C0264A' },
};

export const F = {
  display: 'Fredoka_700Bold',
  displaySemi: 'Fredoka_600SemiBold',
  body: 'Nunito_500Medium',
  bodyBold: 'Nunito_700Bold',
  bodyHeavy: 'Nunito_800ExtraBold',
};

export const shadow = Platform.select({
  web: { boxShadow: '0 6px 24px rgba(214, 58, 120, 0.12)' } as any,
  default: {
    shadowColor: '#D63A78',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
});

export const R = { sm: 12, md: 18, lg: 24, xl: 32, pill: 999 };
