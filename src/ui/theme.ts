import type { ColorTheme } from '../data/settings';

type MoneyColors = { income: string; expense: string };

type Colors = {
  bg: string;
  card: string;
  text: string;
  muted: string;
  line: string;
  accent: string;
  tint: string;
  onAccent: string;
  action?: string;
} & MoneyColors;

type Hero = {
  surface: string;
  text: string;
  muted: string;
  line: string;
  inset: string;
  pressed: string;
} & MoneyColors;

type Theme = { label: string; light: Colors; dark: Colors; hero: Hero };

export const palettes: Record<ColorTheme, Theme> = {
  persona3: {
    label: 'Persona 3',
    light: {
      bg: '#f2f6fd',
      card: '#ffffff',
      text: '#142749',
      muted: '#495d7a',
      line: '#d6e1f2',
      accent: '#2056bf',
      tint: '#e5eeff',
      onAccent: '#ffffff',
      income: '#087568',
      expense: '#a34223',
    },
    dark: {
      bg: '#101a2e',
      card: '#182641',
      text: '#edf4ff',
      muted: '#b5c3dc',
      line: '#354967',
      accent: '#a4c5ff',
      tint: '#233c64',
      onAccent: '#10284d',
      income: '#82e5d0',
      expense: '#ffad79',
    },
    hero: {
      surface: '#173c83',
      text: '#f7faff',
      muted: '#cbdcff',
      line: '#557ab9',
      inset: '#254d96',
      pressed: '#335fa9',
      income: '#9ee9d9',
      expense: '#ffd29b',
    },
  },
  persona3Portable: {
    label: 'Persona 3 Portable',
    light: {
      bg: '#fcf3f8',
      card: '#ffffff',
      text: '#361b30',
      muted: '#6d4e64',
      line: '#ead5e3',
      accent: '#a5246a',
      tint: '#fae2f0',
      onAccent: '#ffffff',
      income: '#0c746f',
      expense: '#ac3657',
    },
    dark: {
      bg: '#21141f',
      card: '#2e1d2b',
      text: '#fff0f7',
      muted: '#d6b7cc',
      line: '#57374c',
      accent: '#ffabd8',
      tint: '#512b45',
      onAccent: '#43102d',
      income: '#87e2d6',
      expense: '#ff9db0',
    },
    hero: {
      surface: '#8a1955',
      text: '#fff5fa',
      muted: '#fbd5e9',
      line: '#c376a1',
      inset: '#9e2d6a',
      pressed: '#a73974',
      income: '#b1f2df',
      expense: '#ffd2c5',
    },
  },
  persona4: {
    label: 'Persona 4',
    light: {
      bg: '#fbf7e9',
      card: '#fffef9',
      text: '#221b0a',
      muted: '#665734',
      line: '#e9ddb9',
      accent: '#775400',
      action: '#f9d54b',
      tint: '#f9edb6',
      onAccent: '#2f2308',
      income: '#32CD32',
      expense: '#96382a',
    },
    dark: {
      bg: '#211c12',
      card: '#2e2719',
      text: '#fff4d6',
      muted: '#d2c39a',
      line: '#56482c',
      accent: '#ffdc60',
      tint: '#55451f',
      onAccent: '#2f2308',
      income: '#91dcd0',
      expense: '#ffac89',
    },
    hero: {
      surface: '#ffda45',
      text: '#2b2105',
      muted: '#5b460e',
      line: '#bc9019',
      inset: '#f7c92d',
      pressed: '#edba24',
      income: '#005b4f',
      expense: '#8b262d',
    },
  },
  persona5: {
    label: 'Persona 5',
    light: {
      bg: '#faf3f3',
      card: '#ffffff',
      text: '#311c24',
      muted: '#684953',
      line: '#ead6da',
      accent: '#b81f38',
      tint: '#fbe3e7',
      onAccent: '#ffffff',
      income: '#1a6c53',
      expense: '#925104',
    },
    dark: {
      bg: '#21161b',
      card: '#2f2026',
      text: '#fff1f3',
      muted: '#d8bac1',
      line: '#593b45',
      accent: '#ffa4af',
      tint: '#522a36',
      onAccent: '#4a111b',
      income: '#96e6ca',
      expense: '#ffc468',
    },
    hero: {
      surface: '#941a30',
      text: '#fff5f7',
      muted: '#fbd7de',
      line: '#d47484',
      inset: '#a9253c',
      pressed: '#ac3046',
      income: '#a8f1d0',
      expense: '#ffda8a',
    },
  },
};

export function getPalette(theme: ColorTheme, mode: 'light' | 'dark' | 'black') {
  const selected = palettes[theme];
  const dark = mode !== 'light';
  const colors = dark ? selected.dark : selected.light;
  return {
    ...colors,
    bg: mode === 'black' ? '#000000' : colors.bg,
    card: mode === 'black' ? '#151515' : colors.card,
    action: colors.action ?? colors.accent,
    investment: colors.accent,
    red: dark ? '#ff9ead' : '#a43040',
    hero: selected.hero,
  };
}
