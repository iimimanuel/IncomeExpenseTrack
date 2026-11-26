import React, { useState } from 'react';
import { Platform, Switch, View, Linking } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useApp, safely, report } from './context';
import { Button, Card, Choice, Input, Page, Row, Txt, Wrap } from './components';
import type { EditorSpec } from './editor';
import { choices } from './editor';
import { currencies, today } from '../domain/finance';
import { decryptBackup, encryptBackup, makeBackup } from '../data/backup';
import { applyCsv, exportCsv, previewCsv, type CsvKind, type CsvRowResult } from '../data/csv';
import { readFile, shareFile, pickBackupDirectory } from '../platform/files';
import {
  backupPassword,
  enableBiometrics,
  clearPin,
  forgetPassword,
  hasPin,
  rememberPassword,
  setPin,
  verifyPin,
} from '../platform/security';
import { requestReminders } from '../platform/notifications';
import { defaultSettings, homeCards } from '../data/settings';
import { initialTables } from '../domain/defaults';
import { confirm } from './screens';

export function SettingsScreen({ edit }: { edit: (s: EditorSpec) => void }) {
  const { data, commit, configure, hidden, setHidden } = useApp();
  const s = data.settings;
  const [busy, setBusy] = useState(false),
    [query, setQuery] = useState(''),
    [password, setPassword] = useState(''),
    [kind, setKind] = useState<CsvKind>('transactions'),
    [preview, setPreview] = useState<CsvRowResult[] | null>(null),
    [csvSource, setCsvSource] = useState(''),
    [filter, setFilter] = useState('all');
  const work = (fn: () => Promise<unknown>) => {
    setBusy(true);
    void safely(fn).finally(() => setBusy(false));
  };
  const changePin = () =>
    edit({
      title: 'Set or change PIN',
      fields: [
        { key: 'old', label: 'Current PIN (if set)', kind: 'password' },
        { key: 'pin', label: 'New PIN (4–6 digits)', kind: 'password', required: true },
        { key: 'repeat', label: 'Confirm PIN', kind: 'password', required: true },
      ],
      save: async (v) => {
        if ((await hasPin()) && !(await verifyPin(v.old ?? '')))
          throw new Error('Incorrect current PIN.');
        if (v.pin !== v.repeat) throw new Error('PINs do not match.');
        await setPin(v.pin);
      },
    });
  async function importBackup() {
    const raw = await readFile();
    if (raw === null) return;
    const backup = await decryptBackup(raw, password);
    confirm(
      'Replace all finance data?',
      `${backup.tables.transactions.length} entries · ${backup.currency}. Current entries will be replaced.`,
      () =>
        commit((d) => ({
          ...d,
          tables: backup.tables,
          settings: {
            ...d.settings,
            currency: backup.currency,
            defaultAccountId: backup.tables.accounts.find((a) => !a.closed)!.id,
            onboarded: true,
          },
        })),
    );
  }
  async function exportBackup(encrypted: boolean) {
    const backup = makeBackup(data.tables, s.currency);
    const content = encrypted
      ? await encryptBackup(backup, password, Crypto.getRandomBytes)
      : JSON.stringify(backup, null, 2);
    await shareFile(`pocketsense-${today()}.json`, content);
  }
  async function importCsv() {
    const raw = await readFile();
    if (raw === null) return;
    const rows = previewCsv(raw, data.tables, kind, s.defaultAccountId);
    setCsvSource(raw);
    setPreview(rows);
    setFilter('all');
  }
  return (
    <Page>
      <Txt bold size={28}>
        Settings
      </Txt>
      <Card title="General">
        <Row title="Language" />
        <Choice
          value={s.language}
          options={[
            { value: 'en', label: 'English' },
            { value: 'ar', label: 'Arabic' },
          ]}
          onChange={(language) =>
            void safely(() => configure({ language: language as typeof s.language }))
          }
        />
        <Input label="Find currency by code" value={query} onChangeText={setQuery} />
        <Choice
          value={s.currency}
          options={currencies
            .filter((c) => c.includes(query.toUpperCase()))
            .map((value) => ({ value, label: value }))}
          onChange={(currency) =>
            confirm(
              'Change currency?',
              `Amounts will be relabeled ${currency}. No exchange-rate conversion occurs.`,
              () => configure({ currency }),
            )
          }
        />
        <Txt muted>One currency for all accounts. Amounts are not converted.</Txt>
        <Choice
          value={s.theme}
          options={choices(['system', 'light', 'dark', 'black'])}
          onChange={(theme) => void safely(() => configure({ theme: theme as typeof s.theme }))}
        />
      </Card>
      <Card title="Security">
        <Row
          title="Hide amounts by default"
          detail="Hide again at launch and after 30 seconds away."
        />
        <Switch
          value={s.hideAmounts}
          onValueChange={(value) =>
            void safely(async () => {
              await configure({ hideAmounts: value });
              setHidden(value);
            })
          }
        />
        <Row title="Private screen" detail="Block Android screenshots and recent-app previews." />
        <Switch
          value={s.privateScreen}
          onValueChange={(privateScreen) => void safely(() => configure({ privateScreen }))}
        />
        <Button title="Set / change PIN" secondary onPress={changePin} />
        <Button
          title="Remove PIN"
          secondary
          onPress={() =>
            edit({
              title: 'Remove PIN',
              fields: [{ key: 'pin', label: 'Current PIN', kind: 'password', required: true }],
              save: async (v) => {
                if (!(await verifyPin(v.pin))) throw new Error('Incorrect PIN.');
                await clearPin();
                await configure({ biometric: false });
              },
            })
          }
        />
        <Row title="Biometric unlock" />
        <Switch
          value={s.biometric}
          onValueChange={(biometric) =>
            void safely(async () => {
              if (biometric && !(await hasPin())) throw new Error('Set a PIN first.');
              await enableBiometrics(biometric);
              await configure({ biometric });
            })
          }
        />
      </Card>
      <Card title="Reminders">
        <Txt muted>
          Notifications stay private on the Android lock screen. Reminders are scheduled while you
          use the app.
        </Txt>
        <Row title="Enable reminders" />
        <Switch
          value={s.reminders}
          onValueChange={(value) =>
            work(async () => {
              if (value && !(await requestReminders()))
                throw new Error('Notification permission was not granted.');
              await configure({ reminders: value });
            })
          }
        />
        <Row title="Show amounts in reminders" />
        <Switch
          value={s.reminderAmounts}
          onValueChange={(reminderAmounts) => void safely(() => configure({ reminderAmounts }))}
        />
      </Card>
      <Card title="Home page">
        {s.homeOrder.map((key, index) => (
          <View key={key}>
            <Row title={key} />
            <Wrap>
              <Button
                title="↑"
                secondary
                disabled={index === 0}
                onPress={() => {
                  const order = [...s.homeOrder];
                  [order[index - 1], order[index]] = [order[index], order[index - 1]];
                  void safely(() => configure({ homeOrder: order }));
                }}
              />
              <Button
                title="↓"
                secondary
                disabled={index === s.homeOrder.length - 1}
                onPress={() => {
                  const order = [...s.homeOrder];
                  [order[index + 1], order[index]] = [order[index], order[index + 1]];
                  void safely(() => configure({ homeOrder: order }));
                }}
              />
              {!['Loans', 'Savings circles'].includes(key) && (
                <Button
                  title={s.hiddenCards.includes(key) ? 'Show' : 'Hide'}
                  secondary
                  onPress={() =>
                    void safely(() =>
                      configure({
                        hiddenCards: s.hiddenCards.includes(key)
                          ? s.hiddenCards.filter((c) => c !== key)
                          : [...s.hiddenCards, key],
                      }),
                    )
                  }
                />
              )}
            </Wrap>
          </View>
        ))}
      </Card>
      <Card title="Backup & restore">
        <Txt muted>
          Backups contain all finance records and the currency. Import replaces your current records
          only after validation and confirmation.
        </Txt>
        <Input
          label="Backup password"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />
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
            onPress={() => work(importBackup)}
          />
        </Wrap>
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
        {s.backupDirectory ? (
          <>
            <Txt muted>
              Enabled. Writes once per day when the app is opened or changed, retaining the newest
              10 app-created daily backups.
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
      </Card>
      <Card title="CSV files">
        <Choice
          value={kind}
          options={choices(['transactions', 'categories', 'merchants'])}
          onChange={(value) => {
            setKind(value as CsvKind);
            setPreview(null);
          }}
        />
        <Txt muted>
          {kind === 'transactions'
            ? 'Columns: date, type, amount, description, category, merchant, account. Dates use yyyy-MM-dd; amounts use a decimal point. Transfers are excluded.'
            : kind === 'categories'
              ? 'Columns: name, type, color, parent. Parents must be main categories of the same type.'
              : 'Column: name.'}
        </Txt>
        <Wrap>
          <Button
            title="Export CSV"
            disabled={busy}
            onPress={() =>
              work(() => shareFile(`pocketsense-${kind}.csv`, exportCsv(data.tables, kind)))
            }
          />
          <Button title="Import CSV" secondary disabled={busy} onPress={() => work(importCsv)} />
        </Wrap>
        {preview && (
          <>
            <Choice
              value={filter}
              options={['all', 'new', 'duplicate', 'rejected'].map((value) => ({
                value,
                label: `${value} (${preview.filter((r) => value === 'all' || r.state === value).length})`,
              }))}
              onChange={setFilter}
            />
            {preview
              .filter((r) => filter === 'all' || r.state === filter)
              .map((r) => (
                <Row
                  key={r.row}
                  title={`Row ${r.row} · ${r.state} · ${r.label}`}
                  detail={r.reason}
                />
              ))}
            <Button
              title="Add new rows"
              disabled={busy || !preview.some((r) => r.state === 'new')}
              onPress={() =>
                work(async () => {
                  await commit((d) => ({
                    ...d,
                    tables: applyCsv(
                      d.tables,
                      previewCsv(csvSource, d.tables, kind, d.settings.defaultAccountId),
                    ),
                  }));
                  setPreview(null);
                })
              }
            />
          </>
        )}
      </Card>
      <Card title="About">
        <Txt bold>Pocket Sense · React Native port</Txt>
        <Txt muted>
          GPL-3.0-or-later · Based on upstream 2.7.0, commit
          3e8f626a0bcd6868ddec199cfabd9f97c248e4e4.
        </Txt>
        <Button
          title="Source & license"
          secondary
          onPress={() => void Linking.openURL('https://github.com/software-ace/PocketSense')}
        />
        <Button
          title="Erase all data"
          danger
          onPress={() =>
            edit({
              title: 'Erase all local data',
              fields: [
                { key: 'confirm', label: 'Type ERASE to confirm', required: true },
                { key: 'pin', label: 'Current PIN (if set)', kind: 'password' },
              ],
              confirmLabel: 'Erase permanently',
              save: async (v) => {
                if (v.confirm !== 'ERASE') throw new Error('Type ERASE exactly.');
                if ((await hasPin()) && !(await verifyPin(v.pin ?? '')))
                  throw new Error('Incorrect PIN.');
                await commit(() => ({ tables: initialTables(), settings: defaultSettings() }));
                await clearPin();
                await forgetPassword();
                setHidden(true);
              },
            })
          }
        />
      </Card>
    </Page>
  );
}
