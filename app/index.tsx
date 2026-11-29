import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AppState,
  BackHandler,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  View,
  useColorScheme,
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
  CurrencyPicker,
  FloatingEntryButton,
  Icon,
  Input,
  Page,
  ThemeProvider,
  Txt,
  Wrap,
  usePalette,
} from '../src/ui/components';
import { Brand, Navigation, WorkspaceHeader } from '../src/ui/navigation';
import { PinPad } from '../src/ui/pin-pad';
import { openPinSetup } from '../src/ui/pin-setup';
import { BackupImport } from '../src/ui/backup-import';
import { Editor, EditorSpec } from '../src/ui/editor';
import { useForms } from '../src/ui/forms';
import { Screens } from '../src/ui/screens';
import { hasNewEntryButton, type Screen } from '../src/ui/tabs/tab-config';
import {
  backupPassword,
  biometricUnlock,
  clearPin,
  forgetPassword,
  getPinLength,
  hasPin,
  isBiometricUnlockEnabled,
  verifyPin,
} from '../src/platform/security';
import { syncReminders } from '../src/platform/notifications';
import { automaticBackup } from '../src/platform/files';
import { isSystemFilePickerOpen } from '../src/platform/system-file-picker';
import { encryptBackup, makeBackup } from '../src/data/backup';
import { today } from '../src/domain/finance';
import { initialTables } from '../src/domain/defaults';
import { parseVoice } from '../src/domain/voice';
import { recognizeSpeech } from '../src/platform/voice';
import { loadAppearance, saveAppearance, type Appearance } from '../src/platform/appearance';
import { getPalette } from '../src/ui/theme';
import { makeDemoData } from '../src/data/demo';

export default function App() {
  const [data, setData] = useState<AppData | null>(null),
    [error, setError] = useState(''),
    [locked, setLocked] = useState<boolean | null>(null),
    [pin, setPinValue] = useState(''),
    [pinLength, setPinLength] = useState<number | null>(),
    [busy, setBusy] = useState(false),
    [biometricsEnabled, setBiometricsEnabled] = useState(false),
    [quick, setQuick] = useState<string | null>(null),
    [resetText, setResetText] = useState(''),
    [resetVisible, setResetVisible] = useState(false);
  const background = useRef<{ startedAt: number; systemFilePicker: boolean } | null>(null);
  const unlockPending = useRef(false);
  const pinStarted = useRef(false);
  const [appearance, setAppearance] = useState<Appearance>({
    theme: 'system',
    colorTheme: 'persona3',
  });
  const system = useColorScheme();
  const mode =
    appearance.theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.theme;
  const palette = getPalette(appearance.colorTheme, mode);
  const applyAppearance = useCallback(async ({ theme, colorTheme }: Appearance) => {
    const next = { theme, colorTheme };
    setAppearance(next);
    await saveAppearance(next).catch(() => {});
  }, []);
  const load = useCallback(async () => {
    try {
      setError('');
      const next = await loadData();
      await applyAppearance(next.settings);
      setData(next);
      return true;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return false;
    }
  }, [applyAppearance]);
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
    void Promise.all([hasPin(), loadAppearance().catch(() => null)])
      .then(([value, saved]) => {
        if (saved) setAppearance(saved);
        setLocked(value);
        if (!value) void load();
      })
      .catch((e) => setError(String(e)));
  }, []);
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        background.current ??= {
          startedAt: Date.now(),
          systemFilePicker: isSystemFilePickerOpen(),
        };
      } else if (background.current) {
        const { startedAt, systemFilePicker } = background.current;
        background.current = null;
        if (!systemFilePicker && Date.now() - startedAt >= 30000)
          void hasPin()
            .then((value) => setLocked(value))
            .catch(() => setLocked(true));
      }
    });
    return () => listener.remove();
  }, []);
  const unlock = useCallback(
    async (pinValue?: string, automatic = false) => {
      if (unlockPending.current) return;
      unlockPending.current = true;
      setBusy(true);
      try {
        const ok = pinValue === undefined ? await biometricUnlock() : await verifyPin(pinValue);
        if (!ok) throw new Error('Could not unlock. Try again.');
        setPinValue('');
        pinStarted.current = false;
        if (await load()) setLocked(false);
      } catch (e) {
        if (pinValue !== undefined) {
          setPinValue('');
          pinStarted.current = false;
        }
        if (!automatic) setError(e instanceof Error ? e.message : String(e));
      } finally {
        unlockPending.current = false;
        setBusy(false);
      }
    },
    [load],
  );
  useEffect(() => {
    if (!locked) {
      setPinLength(undefined);
      return;
    }
    if (Platform.OS !== 'android') return;
    let cancelled = false;
    void getPinLength()
      .catch(() => null)
      .then((length) => {
        if (!cancelled) setPinLength(length);
      });
    void isBiometricUnlockEnabled()
      .then((enabled) => {
        if (cancelled) return;
        setBiometricsEnabled(enabled);
        if (enabled && !pinStarted.current) void unlock(undefined, true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [locked, unlock]);
  useEffect(() => {
    if (!locked || busy || resetVisible || pinLength === undefined) return;
    if (pin.length < (pinLength ?? 4)) return;
    // Older records learn the PIN length after the first successful check.
    const timer = setTimeout(
      () => void unlock(pin),
      pinLength === null && pin.length < 6 ? 1500 : 0,
    );
    return () => clearTimeout(timer);
  }, [locked, busy, resetVisible, pin, pinLength, unlock]);
  if (!data || locked) {
    return (
      <ThemeProvider palette={palette}>
        <SafeAreaView style={{ flex: 1, backgroundColor: palette.bg }}>
          <StatusBar style={mode === 'light' ? 'dark' : 'light'} />
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              padding: 28,
              flexGrow: 1,
              justifyContent: 'center',
              gap: 14,
              maxWidth: 500,
              width: '100%',
              alignSelf: 'center',
            }}
          >
            {!locked && <Brand />}
            {locked ? (
              <>
                <View style={{ alignItems: 'center', gap: 8 }}>
                  <Icon name="lock" size={19} />
                  <Txt bold heading size={20}>
                    Unlock Pocket Sense
                  </Txt>
                  <Txt muted>Enter your PIN</Txt>
                </View>
                <PinPad
                  value={pin}
                  maxDigits={pinLength ?? 6}
                  disabled={busy || pinLength === undefined || resetVisible}
                  onChange={(value) => {
                    pinStarted.current = Boolean(value);
                    setPinValue(value);
                    setError('');
                  }}
                />
                <View
                  accessibilityLiveRegion="polite"
                  style={{ alignSelf: 'center', minHeight: 18 }}
                >
                  {busy && (
                    <Txt muted size={11}>
                      Checking…
                    </Txt>
                  )}
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap' }}>
                  {biometricsEnabled && (
                    <Pressable
                      accessibilityRole="button"
                      disabled={busy}
                      onPress={() => void unlock()}
                      style={{ paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' }}
                    >
                      <Txt color={palette.accent} size={11}>
                        Use biometrics
                      </Txt>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ expanded: resetVisible }}
                    disabled={busy}
                    onPress={() => setResetVisible(!resetVisible)}
                    style={{ paddingHorizontal: 8, minHeight: 44, justifyContent: 'center' }}
                  >
                    <Txt muted size={11}>
                      Forgot PIN?
                    </Txt>
                  </Pressable>
                </View>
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
                          await applyAppearance(fresh.settings);
                          setData(fresh);
                          setLocked(false);
                          pinStarted.current = false;
                          setPinValue('');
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
                {error
                  ? 'Unable to open your data. Nothing has been erased.'
                  : 'Opening your data…'}
              </Txt>
            )}
            {error ? <Txt color={palette.red}>{error}</Txt> : null}
            {!locked && Boolean(error) ? (
              <Button title="Try again" onPress={() => void load()} />
            ) : null}
          </ScrollView>
        </SafeAreaView>
      </ThemeProvider>
    );
  }
  return (
    <ThemeProvider palette={palette}>
      <Workspace
        initial={data}
        onAppearanceChange={applyAppearance}
        quick={quick}
        consumeQuick={() => setQuick(null)}
        lock={() => void hasPin().then((value) => setLocked(value))}
      />
    </ThemeProvider>
  );
}
type ShellProps = {
  lock: () => void;
  quick: string | null;
  consumeQuick: () => void;
};

function Workspace({
  initial,
  onAppearanceChange,
  ...props
}: ShellProps & {
  initial: AppData;
  onAppearanceChange: (appearance: Appearance) => Promise<void>;
}) {
  const [example, setExample] = useState<AppData | null>(null);
  const [appearance, setAppearance] = useState<Appearance>(initial.settings);
  const system = useColorScheme();
  const mode =
    appearance.theme === 'system' ? (system === 'dark' ? 'dark' : 'light') : appearance.theme;
  const exitDemo = () => setExample(null);
  useEffect(() => {
    if (props.quick) setExample(null);
  }, [props.quick]);

  return (
    <AppProvider
      initial={initial}
      onAppearanceChange={onAppearanceChange}
      onStartDemo={(theme) => {
        setAppearance(theme);
        setExample(makeDemoData(theme));
      }}
    >
      {example && !props.quick ? (
        <AppProvider
          initial={example}
          demo
          onAppearanceChange={async (next) => {
            setAppearance(next);
          }}
        >
          <ThemeProvider palette={getPalette(appearance.colorTheme, mode)}>
            <Shell {...props} quick={null} exitDemo={exitDemo} />
          </ThemeProvider>
        </AppProvider>
      ) : (
        <Shell {...props} />
      )}
    </AppProvider>
  );
}

function Shell({ lock, quick, consumeQuick, exitDemo }: ShellProps & { exitDemo?: () => void }) {
  const { data, configure, setHidden, demo } = useApp();
  const p = usePalette();
  const { width } = useWindowDimensions();
  const system = useColorScheme();
  const wide = width >= 900;
  const [screen, setScreen] = useState<Screen>('Home'),
    [moreOpen, setMoreOpen] = useState(false),
    [editor, setEditor] = useState<EditorSpec | null>(null),
    [backupError, setBackupError] = useState('');
  const showingMore = !wide && moreOpen;
  const backStack = useRef<{ screen: Screen; moreOpen: boolean }[]>([]);
  const go = (next: Screen) => {
    if (next !== screen || showingMore) backStack.current.push({ screen, moreOpen: showingMore });
    setScreen(next);
    setMoreOpen(false);
  };
  const selectTab = (next: Screen) => {
    backStack.current = [];
    setScreen(next);
    setMoreOpen(false);
  };
  const goBack = useCallback(() => {
    if (showingMore) {
      setMoreOpen(false);
      return true;
    }
    const previous = backStack.current.pop();
    if (!previous) return false;
    setScreen(previous.screen);
    setMoreOpen(previous.moreOpen);
    return true;
  }, [showingMore]);
  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const listener = BackHandler.addEventListener('hardwareBackPress', goBack);
    return () => listener.remove();
  }, [goBack]);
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
    if (demo || Platform.OS === 'web') return;
    void (
      data.settings.privateScreen
        ? ScreenCapture.preventScreenCaptureAsync()
        : ScreenCapture.allowScreenCaptureAsync()
    ).catch(report);
  }, [data.settings.privateScreen, demo]);
  useEffect(() => {
    if (demo) return;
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
  }, [data, demo]);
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
  const dark =
    data.settings.theme === 'dark' ||
    data.settings.theme === 'black' ||
    (data.settings.theme === 'system' && system === 'dark');
  const navigation = (
    <Navigation
      wide={wide}
      screen={screen}
      showingMore={showingMore}
      go={selectTab}
      showMore={() => setMoreOpen(true)}
    />
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: p.card, direction: 'ltr' }}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <WorkspaceHeader
        wide={wide}
        lock={lock}
        voice={() => void voice()}
        back={showingMore || backStack.current.length > 0 ? goBack : undefined}
      />
      {exitDemo && (
        <View
          style={{
            paddingHorizontal: 16,
            paddingVertical: 6,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: p.tint,
          }}
        >
          <Txt bold>Demo mode · Sample data</Txt>
          <Button title="Exit demo" secondary icon="log-out" onPress={exitDemo} />
        </View>
      )}
      {Platform.OS === 'web' && (
        <View
          style={{ paddingHorizontal: wide ? 28 : 16, paddingVertical: 5, backgroundColor: p.bg }}
        >
          <Txt size={10} muted>
            Web preview · Data resets on reload.
          </Txt>
        </View>
      )}
      {backupError ? (
        <Pressable onPress={() => setBackupError('')} style={{ padding: 10 }}>
          <Txt color={p.red}>{backupError} · Tap to dismiss</Txt>
        </Pressable>
      ) : null}
      {!data.settings.onboarded ? (
        <Welcome edit={setEditor} />
      ) : (
        <View
          style={{
            flex: 1,
            flexDirection: wide ? 'row' : 'column',
          }}
        >
          {wide && navigation}
          <View style={{ flex: 1, minWidth: 0, backgroundColor: p.bg }}>
            <Screens
              screen={screen}
              showingMore={showingMore}
              forms={forms}
              go={go}
              edit={setEditor}
            />
            {!showingMore && hasNewEntryButton(screen) && (
              <FloatingEntryButton wide={wide} onPress={() => forms.transaction()} />
            )}
          </View>
          {!wide && navigation}
        </View>
      )}
      {editor && <Editor key={editor.title} spec={editor} close={() => setEditor(null)} />}
    </SafeAreaView>
  );
}
function Welcome({ edit }: { edit: (spec: EditorSpec) => void }) {
  const { data, configure, startDemo } = useApp();
  const [importOpen, setImportOpen] = useState(false);
  const p = usePalette();
  const { hero } = p;
  return (
    <Page narrow>
      <View style={{ backgroundColor: hero.surface, borderRadius: 22, padding: 24, gap: 12 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: 13,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: hero.inset,
          }}
        >
          <Icon name="credit-card" color={hero.muted} />
        </View>
        <Txt bold heading size={28} color={hero.text}>
          Track your money
        </Txt>
        <Txt color={hero.muted}>Record income and spending, manage accounts, and plan bills.</Txt>
      </View>
      <Card>
        <CurrencyPicker
          value={data.settings.currency}
          onChange={(currency) => void safely(() => configure({ currency }))}
        />
        <Button
          title="Start tracking"
          icon="arrow-right"
          onPress={() => void safely(() => configure({ onboarded: true, versionSeen: '2.7.0-rn' }))}
        />
        <View style={{ height: 1, backgroundColor: p.line }} />
        <Wrap>
          {startDemo && <Button title="Try demo" icon="play" secondary onPress={startDemo} />}
          <Button
            title="Import a backup"
            icon="upload"
            secondary
            onPress={() => setImportOpen(true)}
          />
          <Button
            title="Set a PIN"
            icon="lock"
            secondary
            onPress={() => void safely(() => openPinSetup(edit))}
          />
        </Wrap>
      </Card>
      {importOpen && <BackupImport close={() => setImportOpen(false)} />}
    </Page>
  );
}
