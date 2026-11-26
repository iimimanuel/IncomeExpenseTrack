import type { Tables } from '../domain/models';
export const homeCards = [
  'Accounts',
  'Loans',
  'Savings circles',
  'Daily spending',
  'Categories',
  'Merchants',
  'Income vs spending',
  'Monthly trend',
  'Month comparison',
  'Weekday averages',
  'Recent activity',
];
export interface Settings {
  currency: string;
  hideAmounts: boolean;
  privateScreen: boolean;
  theme: 'system' | 'light' | 'dark' | 'black';
  language: 'en' | 'ar';
  defaultAccountId: number;
  onboarded: boolean;
  biometric: boolean;
  reminders: boolean;
  reminderAmounts: boolean;
  homeOrder: string[];
  hiddenCards: string[];
  backupDirectory: string | null;
  lastBackupDate: string | null;
  versionSeen: string;
}
export const defaultSettings = (): Settings => ({
  currency: 'JOD',
  hideAmounts: true,
  privateScreen: true,
  theme: 'system',
  language: 'en',
  defaultAccountId: 1,
  onboarded: false,
  biometric: false,
  reminders: false,
  reminderAmounts: false,
  homeOrder: [...homeCards],
  hiddenCards: [],
  backupDirectory: null,
  lastBackupDate: null,
  versionSeen: '',
});
export interface AppData {
  tables: Tables;
  settings: Settings;
}
