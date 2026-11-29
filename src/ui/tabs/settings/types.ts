export type SettingsWork = { busy: boolean; work: (action: () => Promise<unknown>) => void };
