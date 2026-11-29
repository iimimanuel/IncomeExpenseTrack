import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { withSystemFilePicker } from './system-file-picker';
export async function readFile(): Promise<string | null> {
  const result = await withSystemFilePicker(() =>
    DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true }),
  );
  if (result.canceled) return null;
  const asset = result.assets[0];
  if (asset.size && asset.size > 25 * 1024 * 1024)
    throw new Error('Choose a backup smaller than 25 MB.');
  return FileSystem.readAsStringAsync(asset.uri);
}
export async function shareFile(name: string, content: string) {
  if (!FileSystem.cacheDirectory) throw new Error('File storage unavailable.');
  const uri = FileSystem.cacheDirectory + name;
  await FileSystem.writeAsStringAsync(uri, content);
  try {
    await Sharing.shareAsync(uri, {
      mimeType: name.endsWith('.csv') ? 'text/csv' : 'application/json',
      dialogTitle: 'Save Pocket Sense export',
    });
  } finally {
    await FileSystem.deleteAsync(uri, { idempotent: true });
  }
}
export async function pickBackupDirectory(): Promise<string | null> {
  const permission = await withSystemFilePicker(() =>
    FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync(),
  );
  return permission.granted ? permission.directoryUri : null;
}
export async function automaticBackup(directory: string, date: string, encrypted: string) {
  const fs = FileSystem.StorageAccessFramework;
  const name = `pocketsense-auto-${date}.json`;
  const existing = await fs.readDirectoryAsync(directory);
  const match = existing.find((uri) => decodeURIComponent(uri).endsWith(name));
  const uri = match ?? (await fs.createFileAsync(directory, name, 'application/json'));
  await FileSystem.writeAsStringAsync(uri, encrypted);
  const files = (await fs.readDirectoryAsync(directory))
    .filter((uri) => /pocketsense-auto-\d{4}-\d{2}-\d{2}\.json$/.test(decodeURIComponent(uri)))
    .sort((a, b) => decodeURIComponent(a).localeCompare(decodeURIComponent(b)));
  for (const old of files.slice(0, Math.max(0, files.length - 10)))
    await FileSystem.deleteAsync(old, { idempotent: true });
}
