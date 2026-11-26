import * as SQLite from 'expo-sqlite';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { initialTables } from '../domain/defaults';
import { makeBackup, parseBackup } from './backup';
import { defaultSettings, type AppData } from './settings';

let database: SQLite.SQLiteDatabase | undefined;
async function open(): Promise<SQLite.SQLiteDatabase> {
  if (database) return database;
  const db = await SQLite.openDatabaseAsync('pocketsense-encrypted.db');
  try {
    const cipher = await db.getFirstAsync<{ cipher_version: string }>('PRAGMA cipher_version');
    if (!cipher?.cipher_version)
      throw new Error(
        'This app requires an Android development build with SQLCipher. Expo Go cannot open this database.',
      );
    let key = await SecureStore.getItemAsync('pocketsense.database.key');
    if (!key) {
      key = Array.from(Crypto.getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
      await SecureStore.setItemAsync('pocketsense.database.key', key);
    }
    if (!/^[a-f0-9]{64}$/.test(key))
      throw new Error('The database key is invalid. No data was changed.');
    await db.execAsync(
      `PRAGMA key = "x'${key}'"; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK (id=1), document TEXT NOT NULL);`,
    );
    database = db;
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}
export async function loadData(): Promise<AppData> {
  const db = await open();
  const row = await db.getFirstAsync<{ document: string }>(
    'SELECT document FROM app_state WHERE id=1',
  );
  if (row) {
    const value = JSON.parse(row.document) as AppData;
    value.tables = parseBackup(
      JSON.stringify(makeBackup(value.tables, value.settings.currency)),
    ).tables;
    value.settings = { ...defaultSettings(), ...value.settings };
    return value;
  }
  // Migrate the earlier prototype only after a successful encrypted commit.
  const old = await AsyncStorage.getItem('pocketsense.tables.v1');
  const oldSettings = await AsyncStorage.getItem('pocketsense.settings.v1');
  const settings = {
    ...defaultSettings(),
    ...(oldSettings ? JSON.parse(oldSettings) : {}),
    onboarded: Boolean(old),
  };
  const tables = old
    ? parseBackup(JSON.stringify(makeBackup(JSON.parse(old), settings.currency))).tables
    : initialTables();
  const data = { tables, settings };
  await saveData(data);
  if (old) await AsyncStorage.multiRemove(['pocketsense.tables.v1', 'pocketsense.settings.v1']);
  return data;
}
export async function saveData(data: AppData): Promise<void> {
  const db = await open();
  // One SQL statement replaces both tables and currency atomically.
  await db.runAsync(
    'INSERT INTO app_state(id,document) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document',
    JSON.stringify(data),
  );
}
