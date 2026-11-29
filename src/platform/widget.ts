import { NativeModules, Platform } from 'react-native';
import type { AppData } from '../data/settings';
import { accountBalance, formatMoney, isForexConversion, today } from '../domain/finance';

export async function syncReceiptWidget({ tables, settings }: AppData): Promise<void> {
  const widget = NativeModules.PocketSenseAndroid;
  if (Platform.OS !== 'android' || typeof widget?.syncReceiptWidget !== 'function') return;

  const currentMonth = today().slice(0, 7);
  const monthlySpending = new Map<string, number>();
  for (const entry of tables.transactions) {
    const month = entry.date.slice(0, 7);
    if (entry.type === 'expense' && !isForexConversion(entry) && month >= currentMonth)
      monthlySpending.set(month, (monthlySpending.get(month) ?? 0) + entry.amount_fils);
  }
  const balance = tables.accounts.reduce(
    (sum, account) =>
      account.closed || account.kind === 'investment' ? sum : sum + accountBalance(account, tables),
    0,
  );
  const money = (value: number) => formatMoney(value, settings.currency);
  await widget.syncReceiptWidget(
    JSON.stringify({
      balance: money(balance),
      zero: money(0),
      monthlySpending: Object.fromEntries(
        Array.from(monthlySpending, ([month, value]) => [month, money(value)]),
      ),
    }),
  );
}
