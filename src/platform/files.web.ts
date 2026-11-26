export async function readFile(): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.csv';
    input.onchange = async () => resolve(input.files?.[0] ? await input.files[0].text() : null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
export async function shareFile(name: string, content: string) {
  const url = URL.createObjectURL(
    new Blob([content], { type: name.endsWith('.csv') ? 'text/csv' : 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function pickBackupDirectory(): Promise<string | null> {
  throw new Error('Automatic backup requires Android.');
}
export async function automaticBackup(_directory: string, _date: string, _encrypted: string) {
  throw new Error('Automatic backup requires Android.');
}
