import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { colorThemes, type Settings } from '../data/settings';

export type Appearance = Pick<Settings, 'theme' | 'colorTheme'>;

const key = 'pocketsense.appearance';
const modes = ['system', 'light', 'dark', 'black'] as const;

export async function loadAppearance(): Promise<Appearance | null> {
  if (Platform.OS === 'web') return null;
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return null;
  const saved = JSON.parse(raw) as Partial<Appearance> | null;
  const theme = modes.find((mode) => mode === saved?.theme);
  const colorTheme = colorThemes.find((family) => family === saved?.colorTheme);
  return theme && colorTheme ? { theme, colorTheme } : null;
}

export async function saveAppearance(appearance: Appearance) {
  if (Platform.OS !== 'web') await AsyncStorage.setItem(key, JSON.stringify(appearance));
}
