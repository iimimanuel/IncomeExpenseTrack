import type { AppData } from '../data/settings';
export async function requestReminders(): Promise<boolean> {
  throw new Error('Reminder notifications require Android.');
}
export async function syncReminders(_data: AppData) {}
