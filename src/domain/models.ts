/** Database-equivalent models. Money is always integer fils (1/1000 unit). */
export type TransactionType = 'income' | 'expense';
export type AccountKind = 'cash' | 'bank' | 'savings' | 'card' | 'ewallet' | 'investment';
export type Frequency = 'weekly' | 'biweekly' | 'monthly' | 'quarterly' | 'yearly';
export type CircleFrequency = Extract<Frequency, 'weekly' | 'biweekly' | 'monthly'>;

export interface Category {
  id: number;
  uid?: string;
  name: string;
  type: TransactionType;
  color: string;
  parent_id?: number | null;
  purpose?: 'time-deposit';
}
export interface Merchant {
  id: number;
  uid?: string;
  name: string;
}
export interface Account {
  id: number;
  uid?: string;
  name: string;
  kind: AccountKind;
  opening_fils: number;
  currency?: string;
  closed?: 0 | 1;
}
export interface Transaction {
  id: number;
  uid?: string;
  amount_fils: number;
  deposit_ref?: string;
  deposit_closed?: 0 | 1;
  forex_currency?: string;
  forex_received_fils?: number;
  investment_account_id?: number;
  investment_source_currency?: string;
  type: TransactionType;
  date: string;
  description: string;
  merchant?: string | null;
  category_id?: number | null;
  account_id?: number | null;
  loan_id?: number | null;
  circle_id?: number | null;
  created_at?: string;
}
export interface Budget {
  id: number;
  uid?: string;
  category_id: number;
  limit_fils: number;
  period?: 'weekly' | 'monthly';
}
export interface RecurringExpense {
  id: number;
  uid?: string;
  description: string;
  amount_fils: number;
  frequency: Frequency;
  anchor_date: string;
  type?: TransactionType;
  category_id?: number | null;
  merchant?: string | null;
  notes?: string | null;
  active?: 0 | 1;
  account_id?: number | null;
  due_time?: number | null;
  reminder_days?: number | null;
}
export interface Loan {
  id: number;
  uid?: string;
  direction: 'lent' | 'borrowed';
  person: string;
  due_date?: string | null;
  note?: string | null;
  due_time?: number | null;
  reminder_days?: number | null;
}
export interface Circle {
  id: number;
  uid?: string;
  name: string;
  contribution_fils: number;
  rounds: number;
  frequency: CircleFrequency;
  start_date: string;
  payout_round: number;
  note?: string | null;
  due_time?: number | null;
  reminder_days?: number | null;
}
export interface Transfer {
  id: number;
  uid?: string;
  from_account_id: number;
  to_account_id: number;
  amount_fils: number;
  date: string;
  note?: string | null;
  created_at?: string;
}

export interface Tables {
  categories: Category[];
  merchants: Merchant[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: Budget[];
  recurring_expenses: RecurringExpense[];
  loans: Loan[];
  circles: Circle[];
  transfers: Transfer[];
}
export interface Backup {
  format: 'pocketsense-backup';
  version: number;
  exported_at: string;
  currency: string;
  tables: Tables;
}
export const tableNames: (keyof Tables)[] = [
  'categories',
  'merchants',
  'accounts',
  'transactions',
  'budgets',
  'recurring_expenses',
  'loans',
  'circles',
  'transfers',
];
export const emptyTables = (): Tables => ({
  categories: [],
  merchants: [],
  accounts: [{ id: 1, uid: 'cash', name: 'Cash', kind: 'cash', opening_fils: 0, closed: 0 }],
  transactions: [],
  budgets: [],
  recurring_expenses: [],
  loans: [],
  circles: [],
  transfers: [],
});
export const newId = <T extends { id: number }>(rows: T[]) =>
  Math.max(0, ...rows.map((x) => x.id)) + 1;
