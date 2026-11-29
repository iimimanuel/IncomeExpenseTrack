import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert, AppState, Platform } from 'react-native';
import { AppData, Settings } from '../data/settings';
import { saveData } from '../data/store';
import { makeBackup, parseBackup } from '../data/backup';
import { Tables } from '../domain/models';
import type { Appearance } from '../platform/appearance';
import { syncReceiptWidget } from '../platform/widget';
interface Context {
  data: AppData;
  demo: boolean;
  startDemo?: () => void;
  hidden: boolean;
  setHidden: (v: boolean) => void;
  commit: (change: (data: AppData) => AppData) => Promise<void>;
  change: (change: (t: Tables) => Tables) => Promise<void>;
  configure: (patch: Partial<Settings>) => Promise<void>;
}
const Context = createContext<Context>(null!);
export const useApp = () => useContext(Context);
export function AppProvider({
  initial,
  onAppearanceChange,
  demo = false,
  onStartDemo,
  children,
}: {
  initial: AppData;
  onAppearanceChange: (appearance: Appearance) => Promise<void>;
  demo?: boolean;
  onStartDemo?: (appearance: Appearance) => void;
  children: React.ReactNode;
}) {
  const [data, setData] = useState(initial),
    [hidden, setHidden] = useState(initial.settings.hideAmounts);
  const current = useRef(initial),
    queue = useRef(Promise.resolve());
  useEffect(() => {
    if (demo || Platform.OS !== 'android') return;
    const refresh = () => void syncReceiptWidget(data).catch(() => {});
    refresh();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => listener.remove();
  }, [data, demo]);
  const commit = (change: (d: AppData) => AppData) => {
    const pending = queue.current.then(async () => {
      const previous = current.current.settings;
      const next = change(current.current);
      const validated = parseBackup(
        JSON.stringify(makeBackup(next.tables, next.settings.currency)),
      );
      next.tables = validated.tables;
      if (
        !next.tables.accounts.some(
          (a) => a.id === next.settings.defaultAccountId && !a.closed && a.kind !== 'investment',
        )
      )
        next.settings = {
          ...next.settings,
          defaultAccountId: next.tables.accounts.find((a) => !a.closed && a.kind !== 'investment')!
            .id,
        };
      if (!demo) await saveData(next);
      current.current = next;
      setData(next);
      if (
        previous.theme !== next.settings.theme ||
        previous.colorTheme !== next.settings.colorTheme
      )
        await onAppearanceChange(next.settings);
    });
    queue.current = pending.catch(() => {});
    return pending;
  };
  return (
    <Context.Provider
      value={{
        data,
        demo,
        startDemo: onStartDemo && (() => onStartDemo(data.settings)),
        hidden,
        setHidden,
        commit,
        change: (fn) => commit((d) => ({ ...d, tables: fn(d.tables) })),
        configure: (patch) => commit((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function report(error: unknown) {
  if (Platform.OS === 'web') {
    window.alert(error instanceof Error ? error.message : String(error));
    return;
  }
  Alert.alert('Pocket Sense', error instanceof Error ? error.message : String(error));
}
export async function safely(action: () => Promise<unknown>) {
  try {
    await action();
  } catch (error) {
    report(error);
  }
}

export function confirm(title: string, detail: string, action: () => Promise<unknown>) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${title}\n${detail}`)) void safely(action);
    return;
  }
  Alert.alert(title, detail, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Confirm', style: 'destructive', onPress: () => void safely(action) },
  ]);
}
