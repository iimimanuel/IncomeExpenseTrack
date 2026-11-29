import { categorizeInvestments, initialTables } from '../domain/defaults';
import { addMonths, dayAfter, today } from '../domain/finance';
import type { Appearance } from '../platform/appearance';
import { defaultSettings, type AppData } from './settings';

export function makeDemoData({ theme, colorTheme }: Appearance, currentDate = today()): AppData {
  const tables = initialTables();
  const month = currentDate.slice(0, 7) + '-01';
  const category = (key: string) =>
    tables.categories.find((item) => item.uid === `default:${key}`)!.id;
  const money = (amount: number) => amount * 1000;
  tables.accounts = [
    { id: 1, name: 'Everyday Bank', kind: 'bank', opening_fils: money(7_500_000) },
    { id: 2, name: 'Rainy Day Savings', kind: 'savings', opening_fils: money(4_000_000) },
    { id: 3, name: 'Cash', kind: 'cash', opening_fils: money(300_000) },
    { id: 4, name: 'E-wallet', kind: 'ewallet', opening_fils: money(500_000) },
    { id: 5, name: 'USD Investment', kind: 'investment', currency: 'USD', opening_fils: 0 },
  ];
  const expenses = [
    ['groceries', 'Groceries', 'Market Basket', 275_000],
    ['dining', 'Dinner', 'Noodle House', 125_000],
    ['coffee', 'Coffee', 'Corner Coffee', 36_000],
    ['transport', 'Transit top-up', 'City Transit', 85_000],
    ['shopping', 'Household supplies', 'Market Basket', 170_000],
    ['entertainment', 'Movie tickets', 'City Cinema', 110_000],
  ] as const;
  tables.merchants = [...new Set(expenses.map(([, , merchant]) => merchant))].map(
    (name, index) => ({ id: index + 1, name }),
  );
  for (let offset = -12; offset <= 0; offset++) {
    if (offset === -3 || offset === -7) continue;
    const start = addMonths(month, offset);
    const date = (day: number) => {
      const value = dayAfter(start, day - 1);
      return value > currentDate ? currentDate : value;
    };
    tables.transactions.push(
      {
        id: tables.transactions.length + 1,
        date: start,
        type: 'income',
        description: 'Monthly salary',
        amount_fils: money(8_250_000),
        category_id: category('salary'),
        account_id: 1,
      },
      {
        id: tables.transactions.length + 2,
        date: date(2),
        type: 'expense',
        description: 'Apartment rent',
        amount_fils: money(3_150_000),
        category_id: category('housing'),
        account_id: 1,
      },
    );
    for (let index = 0; index < 22; index++) {
      const [kind, description, merchant, amount] = expenses[index % expenses.length];
      tables.transactions.push({
        id: tables.transactions.length + 1,
        date: date(index + 3),
        type: 'expense',
        description,
        merchant,
        amount_fils: money(amount + ((index * 37 + offset + 12) % 9) * 1_000),
        category_id: category(kind),
        account_id: index % 5 === 0 ? 4 : 1,
      });
    }
    if (offset % 2 === 0) {
      const dollars = 50 + ((offset + 12) % 5) * 10;
      tables.transactions.push({
        id: tables.transactions.length + 1,
        date: date(14),
        type: 'expense',
        description: 'Investment contribution',
        amount_fils: money(dollars * (15_800 + (offset + 12) * 25)),
        account_id: 1,
        investment_account_id: 5,
        investment_source_currency: 'IDR',
        forex_currency: 'USD',
        forex_received_fils: money(dollars),
      });
    }
    for (const [account, amount, day] of [
      [2, 900_000, 3],
      [4, 750_000, 12],
      [3, 200_000, 21],
    ]) {
      tables.transfers.push({
        id: tables.transfers.length + 1,
        from_account_id: 1,
        to_account_id: account,
        amount_fils: money(amount),
        date: date(day),
      });
    }
  }
  tables.budgets = [
    { id: 1, category_id: category('groceries'), limit_fils: money(1_250_000), period: 'monthly' },
    { id: 2, category_id: category('dining'), limit_fils: money(900_000), period: 'monthly' },
  ];
  tables.recurring_expenses = [
    {
      id: 1,
      description: 'Apartment rent',
      amount_fils: money(3_150_000),
      frequency: 'monthly',
      anchor_date: month,
      category_id: category('housing'),
      account_id: 1,
      active: 1,
    },
  ];
  tables.loans = [
    { id: 1, direction: 'lent', person: 'Demo friend', due_date: addMonths(month, 1) },
  ];
  tables.transactions.push({
    id: tables.transactions.length + 1,
    date: currentDate,
    type: 'expense',
    description: 'Demo loan',
    amount_fils: money(400_000),
    account_id: 1,
    loan_id: 1,
  });
  tables.circles = [
    {
      id: 1,
      name: 'Weekend Savings Circle',
      contribution_fils: money(100_000),
      rounds: 8,
      frequency: 'weekly',
      start_date: month,
      payout_round: 4,
    },
  ];
  categorizeInvestments(tables);
  return {
    tables,
    settings: {
      ...defaultSettings(),
      theme,
      colorTheme,
      currency: 'IDR',
      onboarded: true,
      hideAmounts: false,
    },
  };
}
