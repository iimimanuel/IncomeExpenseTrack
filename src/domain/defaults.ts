import { emptyTables, type Tables } from './models';
const definitions = [
  ['groceries', 'Groceries', 'expense', '#22c55e'],
  ['dining', 'Dining Out', 'expense', '#f97316'],
  ['coffee', 'Coffee', 'expense', '#b45309'],
  ['transport', 'Transport', 'expense', '#0ea5e9'],
  ['housing', 'Housing', 'expense', '#a855f7'],
  ['utilities', 'Utilities', 'expense', '#eab308'],
  ['entertainment', 'Entertainment', 'expense', '#ec4899'],
  ['shopping', 'Shopping', 'expense', '#ef4444'],
  ['health', 'Health', 'expense', '#14b8a6'],
  ['subscriptions', 'Subscriptions', 'expense', '#f59e0b'],
  ['otherExpense', 'Other Expense', 'expense', '#64748b'],
  ['loansPaid', 'Loans Paid', 'expense', '#d946ef'],
  ['circlePayments', 'Circle Payments', 'expense', '#2563eb'],
  ['salary', 'Salary', 'income', '#16a34a'],
  ['freelance', 'Freelance', 'income', '#0d9488'],
  ['otherIncome', 'Other Income', 'income', '#475569'],
  ['loansReceived', 'Loans Received', 'income', '#65a30d'],
  ['circlePayouts', 'Circle Payouts', 'income', '#059669'],
] as const;
export function initialTables(): Tables {
  const tables = emptyTables();
  tables.categories = definitions.map(([key, name, type, color], i) => ({
    id: i + 1,
    uid: `default:${key}`,
    name,
    type,
    color,
    parent_id: null,
  }));
  const children = [
    ['Fuel', 'transport'],
    ['Taxi', 'transport'],
    ['Parking', 'transport'],
    ['Car Maintenance', 'transport'],
    ['Rent', 'housing'],
    ['Home Maintenance', 'housing'],
    ['Electricity', 'utilities'],
    ['Water', 'utilities'],
    ['Internet', 'utilities'],
    ['Phone', 'utilities'],
    ['Doctor', 'health'],
    ['Pharmacy', 'health'],
    ['Clothes', 'shopping'],
    ['Electronics', 'shopping'],
    ['Bonus', 'salary'],
  ];
  for (const [name, key] of children) {
    const parent = tables.categories.find((c) => c.uid === `default:${key}`)!;
    tables.categories.push({
      id: tables.categories.length + 1,
      name,
      type: parent.type,
      color: parent.color,
      parent_id: parent.id,
    });
  }
  return tables;
}
