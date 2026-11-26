import { initialTables } from '../domain/defaults';
import { defaultSettings, type AppData } from './settings';
// Browser preview deliberately has no persistence; Android uses SQLCipher.
let session: AppData | undefined;
export async function loadData(): Promise<AppData> {
  return session ?? { tables: initialTables(), settings: defaultSettings() };
}
export async function saveData(data: AppData): Promise<void> {
  session = data;
}
