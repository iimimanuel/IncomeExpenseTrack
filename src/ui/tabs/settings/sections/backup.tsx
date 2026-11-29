import React, { useState } from 'react';
import * as Crypto from 'expo-crypto';
import { confirm, useApp } from '../../../context';
import { Button, Card, Input, Txt, Wrap } from '../../../components';
import { BackupImport } from '../../../backup-import';
import type { SettingsWork } from '../types';
import { today } from '../../../../domain/finance';
import { encryptBackup, makeBackup } from '../../../../data/backup';
import { pickBackupDirectory, shareFile } from '../../../../platform/files';
import { forgetPassword, rememberPassword } from '../../../../platform/security';

export function Backup({ busy, work }: SettingsWork) {
  const { data, configure, demo } = useApp();
  const s = data.settings;
  const [password, setPassword] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  async function exportBackup(encrypted: boolean) {
    const backup = makeBackup(data.tables, s.currency);
    const content = encrypted
      ? await encryptBackup(backup, password, Crypto.getRandomBytes)
      : JSON.stringify(backup, null, 2);
    await shareFile(`pocketsense-${today()}.json`, content);
  }

  return (
    <Card title="Backup & restore">
      <Txt muted>
        Backups contain all finance records and the currency. Import replaces your current records
        only after validation and confirmation.
      </Txt>
      <Input label="Backup password" secureTextEntry value={password} onChangeText={setPassword} />
      <Wrap>
        <Button
          title="Export encrypted"
          disabled={busy || !password}
          onPress={() => work(() => exportBackup(true))}
        />
        <Button
          title="Export plain JSON"
          secondary
          disabled={busy}
          onPress={() =>
            confirm(
              'Export unencrypted backup?',
              'Anyone with this file can read its financial data.',
              () => exportBackup(false),
            )
          }
        />
        <Button
          title="Import backup"
          secondary
          disabled={busy}
          onPress={() => setImportOpen(true)}
        />
      </Wrap>
      {!demo && (
        <Button
          title="Enable daily automatic backup"
          secondary
          disabled={busy || !password}
          onPress={() =>
            work(async () => {
              const directory = await pickBackupDirectory();
              if (directory) {
                await rememberPassword(password);
                await configure({ backupDirectory: directory, lastBackupDate: null });
              }
            })
          }
        />
      )}
      {!demo && s.backupDirectory ? (
        <>
          <Txt muted>
            Enabled. Writes once per day when the app is opened or changed, retaining the newest 10
            app-created daily backups.
          </Txt>
          <Button
            title="Disable automatic backup"
            secondary
            onPress={() =>
              work(async () => {
                await configure({ backupDirectory: null, lastBackupDate: null });
                await forgetPassword();
              })
            }
          />
        </>
      ) : null}
      {importOpen && <BackupImport close={() => setImportOpen(false)} />}
    </Card>
  );
}
