import type { Tables } from '../domain/models';
import {
  defaultDashboardOrder,
  restoreDashboardOrder,
  restoreHiddenDashboardSections,
  type DashboardSectionId,
} from './dashboard-layout';

export const colorThemes = ['persona3', 'persona3Portable', 'persona4', 'persona5'] as const;
export type ColorTheme = (typeof colorThemes)[number];

export interface Settings {
  currency: string;
  hideAmounts: boolean;
  privateScreen: boolean;
  theme: 'system' | 'light' | 'dark' | 'black';
  colorTheme: ColorTheme;
  defaultAccountId: number;
  onboarded: boolean;
  biometric: boolean;
  reminders: boolean;
  reminderAmounts: boolean;
  homeOrder: DashboardSectionId[];
  hiddenCards: DashboardSectionId[];
  monthlyTrendMonths: 6 | 12;
  backupDirectory: string | null;
  lastBackupDate: string | null;
  versionSeen: string;
}
export const defaultSettings = (): Settings => ({
  currency: 'JOD',
  hideAmounts: true,
  privateScreen: true,
  theme: 'system',
  colorTheme: 'persona3',
  defaultAccountId: 1,
  onboarded: false,
  biometric: false,
  reminders: false,
  reminderAmounts: false,
  homeOrder: defaultDashboardOrder(),
  hiddenCards: [],
  monthlyTrendMonths: 6,
  backupDirectory: null,
  lastBackupDate: null,
  versionSeen: '',
});
export function restoreSettings(
  saved:
    | (Omit<
        Partial<Settings>,
        'colorTheme' | 'homeOrder' | 'hiddenCards' | 'monthlyTrendMonths'
      > & {
        language?: unknown;
        colorTheme?: unknown;
        homeOrder?: unknown;
        hiddenCards?: unknown;
        monthlyTrendMonths?: unknown;
      })
    | null,
): Settings {
  const { language: _legacyLanguage, ...settings } = saved ?? {};
  const defaults = defaultSettings();
  return {
    ...defaults,
    ...settings,
    colorTheme: colorThemes.find((theme) => theme === settings.colorTheme) ?? defaults.colorTheme,
    homeOrder: restoreDashboardOrder(settings.homeOrder),
    hiddenCards: restoreHiddenDashboardSections(settings.hiddenCards),
    monthlyTrendMonths: settings.monthlyTrendMonths === 12 ? 12 : defaults.monthlyTrendMonths,
  };
}
export interface AppData {
  tables: Tables;
  settings: Settings;
}
