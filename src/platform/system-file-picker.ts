let openPickers = 0;

export function isSystemFilePickerOpen() {
  return openPickers > 0;
}

export async function withSystemFilePicker<T>(pick: () => Promise<T>): Promise<T> {
  openPickers++;
  try {
    return await pick();
  } finally {
    openPickers--;
  }
}
