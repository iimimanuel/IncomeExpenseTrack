import React, { useEffect, useRef, useState } from 'react';
import {
  AppState,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ScreenCapture from 'expo-screen-capture';
import * as Crypto from 'expo-crypto';
import { loadData, saveData } from '../src/data/store';
import { AppData, defaultSettings } from '../src/data/settings';
import { AppProvider, useApp, report, safely } from '../src/ui/context';
import {
  Button,
  Card,
  Choice,
  Input,
  Page,
  ThemeProvider,
  Txt,
  Wrap,
  usePalette,
} from '../src/ui/components';
import { Editor, EditorSpec } from '../src/ui/editor';
import { useForms } from '../src/ui/forms';
import { Accounts, Activity, Catalog, Home, Planning, Screen } from '../src/ui/screens';
import { SettingsScreen } from '../src/ui/settings-screen';
import {
  backupPassword,
  biometricUnlock,
  clearPin,
  forgetPassword,
  hasPin,
  setPin,
  verifyPin,
} from '../src/platform/security';
import { syncReminders } from '../src/platform/notifications';
import { automaticBackup } from '../src/platform/files';
import { encryptBackup, makeBackup } from '../src/data/backup';
import { currencies, today } from '../src/domain/finance';
import { initialTables } from '../src/domain/defaults';
import { parseVoice } from '../src/domain/voice';
import { recognizeSpeech } from '../src/platform/voice';

export default function App() {
  const [data, setData] = useState<AppData | null>(null),
    [error, setError] = useState(''),
    [locked, setLocked] = useState<boolean | null>(null),
    [pin, setPinValue] = useState(''),
    [busy, setBusy] = useState(false),
    [quick, setQuick] = useState<string | null>(null),
    [resetText, setResetText] = useState(''),
    [resetVisible, setResetVisible] = useState(false);
  const background = useRef<number | null>(null);
  async function load() {
    try {
      setError('');
      setData(await loadData());
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  }
  useEffect(() => {
    const enqueue = async (url: string | null) => {
      const action = url?.match(/[?&]quick=(expense|income|voice)/)?.[1];
      if (!action) return;
      try {
        if (await hasPin()) setLocked(true);
        setQuick(action);
      } catch (e) {
        setLocked(true);
        setError(String(e));
      }
    };
    void Linking.getInitialURL().then(enqueue);
    const listener = Linking.addEventListener('url', (event) => void enqueue(event.url));
    if (Platform.OS !== 'web') void ScreenCapture.preventScreenCaptureAsync().catch(report);
    return () => listener.remove();
  }, []);
  useEffect(() => {
    void hasPin()
      .then((value) => {
        setLocked(value);
        if (!value) void load();
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        background.current ??= Date.now();
      } else if (background.current) {
        const elapsed = Date.now() - background.current;
        background.current = null;
        if (elapsed >= 30000)
          void hasPin()
            .then((value) => setLocked(value))
            .catch(() => setLocked(true));
      }
    });
    return () => listener.remove();
  }, []);
  async function unlock(biometric = false) {
    setBusy(true);
    try {
      const ok = biometric ? await biometricUnlock() : await verifyPin(pin);
      if (!ok) throw new Error('Could not unlock. Try again.');
      setPinValue('');
      if (await load()) setLocked(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  if (!data || locked) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f6fa' }}>
        <View
          style={{
            padding: 28,
            flex: 1,
            justifyContent: 'center',
            gap: 18,
            maxWidth: 500,
            width: '100%',
            alignSelf: 'center',
          }}
        >
          <Txt bold size={30}>
            Pocket Sense
          </Txt>
          {locked ? (
            <>
              <Txt muted>Unlock your private money tracker</Txt>
              <Input
                label="PIN"
                secureTextEntry
                keyboardType="number-pad"
                maxLength={6}
                value={pin}
                onChangeText={setPinValue}
              />
              <Button
                title={busy ? 'Checking…' : 'Unlock'}
                disabled={busy}
                onPress={() => void unlock()}
              />
              <Button
                title="Use biometrics"
                secondary
                disabled={busy}
                onPress={() => void unlock(true)}
              />
              <Button
                title="Forgot PIN?"
                secondary
                onPress={() => setResetVisible(!resetVisible)}
              />
              {resetVisible && (
                <>
                  <Txt muted>
                    Erase all local records to remove the lock. Existing backup files are not
                    deleted.
                  </Txt>
                  <Input
                    label="Type ERASE to confirm"
                    value={resetText}
                    onChangeText={setResetText}
                  />
                  <Button
                    title="Erase data and reset PIN"
                    danger
                    disabled={resetText !== 'ERASE' || busy}
                    onPress={() => {
                      setBusy(true);
                      void safely(async () => {
                        const fresh = { tables: initialTables(), settings: defaultSettings() };
                        await saveData(fresh);
                        await clearPin();
                        await forgetPassword();
                        setData(fresh);
                        setLocked(false);
                        setResetText('');
                        setResetVisible(false);
                      }).finally(() => setBusy(false));
                    }}
                  />
                </>
              )}
            </>
          ) : (
            <Txt muted>
              {error ? 'Unable to open your data. Nothing has been erased.' : 'Opening your data…'}
            </Txt>
          )}
          {error ? <Txt color="#c2344f">{error}</Txt> : null}
          {!locked && Boolean(error) ? (
            <Button title="Try again" onPress={() => void load()} />
          ) : null}
        </View>
      </SafeAreaView>
    );
  }
  return (
    <AppProvider initial={data}>
      <ThemeProvider>
        <Shell
          quick={quick}
          consumeQuick={() => setQuick(null)}
          lock={() => void hasPin().then((value) => setLocked(value))}
        />
      </ThemeProvider>
    </AppProvider>
  );
}
function Shell({
  lock,
  quick,
  consumeQuick,
}: {
  lock: () => void;
  quick: string | null;
  consumeQuick: () => void;
}) {
  const { data, configure, hidden, setHidden } = useApp();
  const p = usePalette();
  const { width } = useWindowDimensions();
  const [screen, setScreen] = useState<Screen>('Home'),
    [editor, setEditor] = useState<EditorSpec | null>(null),
    [backupError, setBackupError] = useState('');
  const forms = useForms(setEditor);
  const voice = () =>
    safely(async () => {
      const sentence = await recognizeSpeech();
      if (sentence) forms.transaction(undefined, parseVoice(sentence));
    });
  useEffect(() => {
    if (!quick) return;
    consumeQuick();
    if (quick === 'voice') void voice();
    else forms.transaction(undefined, { type: quick });
  }, [quick]);
  const background = useRef<number | null>(null),
    jobs = useRef(Promise.resolve());
  useEffect(() => {
    if (Platform.OS === 'web') return;
    void (
      data.settings.privateScreen
        ? ScreenCapture.preventScreenCaptureAsync()
        : ScreenCapture.allowScreenCaptureAsync()
    ).catch(report);
  }, [data.settings.privateScreen]);
  useEffect(() => {
    jobs.current = jobs.current
      .then(() => syncReminders(data))
      .catch((e) => setBackupError(`Reminders: ${e instanceof Error ? e.message : String(e)}`));
    if (data.settings.backupDirectory && data.settings.lastBackupDate !== today()) {
      jobs.current = jobs.current
        .then(async () => {
          const password = await backupPassword();
          if (!password)
            throw new Error('Automatic backup password is unavailable. Enable backup again.');
          await automaticBackup(
            data.settings.backupDirectory!,
            today(),
            await encryptBackup(
              makeBackup(data.tables, data.settings.currency),
              password,
              Crypto.getRandomBytes,
            ),
          );
          await configure({ lastBackupDate: today() });
        })
        .catch((e) =>
          setBackupError(`Automatic backup: ${e instanceof Error ? e.message : String(e)}`),
        );
    }
  }, [data]);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') background.current ??= Date.now();
      else if (background.current) {
        if (Date.now() - background.current >= 30000 && data.settings.hideAmounts) setHidden(true);
        background.current = null;
      }
    });
    return () => listener.remove();
  }, [data.settings.hideAmounts]);
  const screens: Screen[] = [
    'Home',
    'Activity',
    'Accounts',
    'Budgets',
    'Recurring',
    'Loans',
    'Savings circles',
    'Categories',
    'Merchants',
    'Settings',
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.bg }}>
      <StatusBar
        style={data.settings.theme === 'dark' || data.settings.theme === 'black' ? 'light' : 'auto'}
      />
      <View
        style={{
          paddingHorizontal: 20,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderColor: p.line,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Txt bold size={17}>
          ◈ Pocket Sense
        </Txt>
        <Wrap>
          <Button
            title={hidden ? 'Show amounts' : 'Hide amounts'}
            secondary
            onPress={() => setHidden(!hidden)}
          />
          <Button title="Lock" secondary onPress={lock} />
          <Button title="Voice" secondary onPress={() => void voice()} />
        </Wrap>
      </View>
      {Platform.OS === 'web' && (
        <View style={{ padding: 8, backgroundColor: p.tint }}>
          <Txt size={12}>
            Browser preview · data lasts only for this session · Android security and device
            features require the native build.
          </Txt>
        </View>
      )}
      {backupError ? (
        <Pressable onPress={() => setBackupError('')} style={{ padding: 10 }}>
          <Txt color={p.red}>{backupError} · Tap to dismiss</Txt>
        </Pressable>
      ) : null}
      {!data.settings.onboarded ? (
        <Welcome
          edit={setEditor}
          openSettings={() => {
            void configure({ onboarded: true });
            setScreen('Settings');
          }}
        />
      ) : (
        <View style={{ flex: 1, flexDirection: width >= 900 ? 'row' : 'column' }}>
          <ScrollView
            horizontal={width < 900}
            style={
              width >= 900
                ? { width: 180, flexGrow: 0, backgroundColor: p.card }
                : { maxHeight: 56, backgroundColor: p.card }
            }
            contentContainerStyle={{ padding: 8, gap: 6 }}
          >
            {screens.map((s) => (
              <Pressable
                key={s}
                accessibilityRole="tab"
                aria-selected={s === screen}
                onPress={() => setScreen(s)}
                style={{
                  paddingVertical: 10,
                  paddingHorizontal: 14,
                  borderRadius: 10,
                  backgroundColor: s === screen ? p.tint : p.card,
                }}
              >
                <Txt bold={s === screen} color={s === screen ? p.accent : p.muted} size={13}>
                  {s}
                </Txt>
              </Pressable>
            ))}
          </ScrollView>
          <View style={{ flex: 1 }}>
            {screen === 'Home' ? (
              <Home forms={forms} go={setScreen} />
            ) : screen === 'Activity' ? (
              <Activity forms={forms} />
            ) : screen === 'Accounts' ? (
              <Accounts forms={forms} />
            ) : screen === 'Categories' || screen === 'Merchants' ? (
              <Catalog kind={screen} forms={forms} />
            ) : screen === 'Settings' ? (
              <SettingsScreen edit={setEditor} />
            ) : (
              <Planning screen={screen} forms={forms} />
            )}
          </View>
        </View>
      )}
      {editor && <Editor key={editor.title} spec={editor} close={() => setEditor(null)} />}
    </SafeAreaView>
  );
}
function Welcome({
  edit,
  openSettings,
}: {
  edit: (spec: EditorSpec) => void;
  openSettings: () => void;
}) {
  const { data, configure } = useApp();
  const [search, setSearch] = useState('');
  return (
    <Page>
      <Card>
        <Txt bold size={32}>
          Make sense of your money.
        </Txt>
        <Txt muted>Track spending, plan bills and manage accounts privately on your device.</Txt>
        <Input label="Choose your currency" value={search} onChangeText={setSearch} />
        <Choice
          value={data.settings.currency}
          options={currencies
            .filter((c) => c.includes(search.toUpperCase()))
            .map((value) => ({ value, label: value }))}
          onChange={(currency) => void safely(() => configure({ currency }))}
        />
        <Wrap>
          <Button
            title="Start tracking"
            onPress={() =>
              void safely(() => configure({ onboarded: true, versionSeen: '2.7.0-rn' }))
            }
          />
          <Button title="Import a backup" secondary onPress={openSettings} />
          <Button
            title="Set a PIN"
            secondary
            onPress={() =>
              edit({
                title: 'Protect your app',
                fields: [
                  { key: 'pin', label: 'PIN (4–6 digits)', kind: 'password', required: true },
                  { key: 'confirm', label: 'Confirm PIN', kind: 'password', required: true },
                ],
                save: async (v) => {
                  if (v.pin !== v.confirm) throw new Error('PINs do not match.');
                  await setPin(v.pin);
                },
              })
            }
          />
        </Wrap>
      </Card>
    </Page>
  );
}
