import React, { useState } from 'react';
import { decryptBackup } from '../data/backup';
import type { Backup } from '../domain/models';
import { readFile } from '../platform/files';
import { Button, Input, Txt, usePalette } from './components';
import { useApp } from './context';
import { BottomSheet } from './bottom-sheet';

export function BackupImport({ close }: { close: () => void }) {
  const { commit } = useApp();
  const p = usePalette();
  const [password, setPassword] = useState('');
  const [backup, setBackup] = useState<Backup>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(operation: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await operation();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet title="Import backup" busy={busy} close={close}>
      {backup ? (
        <>
          <Txt bold>Replace all finance data?</Txt>
          <Txt muted>
            {backup.tables.transactions.length} entries · {backup.currency}. Your current records
            will be replaced.
          </Txt>
          <Button
            title="Replace data"
            danger
            disabled={busy}
            onPress={() =>
              void run(async () => {
                await commit((d) => ({
                  ...d,
                  tables: backup.tables,
                  settings: {
                    ...d.settings,
                    currency: backup.currency,
                    defaultAccountId: backup.tables.accounts.find((account) => !account.closed)!.id,
                    onboarded: true,
                  },
                }));
                close();
              })
            }
          />
        </>
      ) : (
        <>
          <Input
            label="Password (encrypted backups only)"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
          <Button
            title="Choose backup file"
            icon="upload"
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const raw = await readFile();
                if (raw !== null) {
                  setBackup(await decryptBackup(raw, password));
                  setPassword('');
                }
              })
            }
          />
        </>
      )}
      {error && <Txt color={p.red}>{error}</Txt>}
    </BottomSheet>
  );
}
