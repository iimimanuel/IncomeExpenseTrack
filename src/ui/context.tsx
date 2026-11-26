import React, { createContext, useContext, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';
import { AppData, Settings } from '../data/settings';
import { saveData } from '../data/store';
import { makeBackup, parseBackup } from '../data/backup';
import { Tables } from '../domain/models';
interface Context {
  data: AppData;
  hidden: boolean;
  setHidden: (v: boolean) => void;
  commit: (change: (data: AppData) => AppData) => Promise<void>;
  change: (change: (t: Tables) => Tables) => Promise<void>;
  configure: (patch: Partial<Settings>) => Promise<void>;
}
const Context = createContext<Context>(null!);
export const useApp = () => useContext(Context);
export const useOptionalApp = () => useContext(Context) as Context | null;
export function AppProvider({
  initial,
  children,
}: {
  initial: AppData;
  children: React.ReactNode;
}) {
  const [data, setData] = useState(initial),
    [hidden, setHidden] = useState(initial.settings.hideAmounts);
  const current = useRef(initial),
    queue = useRef(Promise.resolve());
  const commit = (change: (d: AppData) => AppData) => {
    const pending = queue.current.then(async () => {
      const next = change(current.current);
      const validated = parseBackup(
        JSON.stringify(makeBackup(next.tables, next.settings.currency)),
      );
      next.tables = validated.tables;
      if (!next.tables.accounts.some((a) => a.id === next.settings.defaultAccountId && !a.closed))
        next.settings = {
          ...next.settings,
          defaultAccountId: next.tables.accounts.find((a) => !a.closed)!.id,
        };
      await saveData(next);
      current.current = next;
      setData(next);
    });
    queue.current = pending.catch(() => {});
    return pending;
  };
  return (
    <Context.Provider
      value={{
        data,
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
