import type { Account, Category, Circle, Frequency, Loan, Tables, Transaction } from './models';

export const currencies =
  'JOD SAR AED KWD QAR BHD OMR EGP IQD LBP SYP MAD DZD TND LYD YER SDG MRU DJF SOS KMF USD EUR GBP JPY CNY CHF CAD AUD HKD SGD SEK KRW NOK NZD INR MXN TWD ZAR BRL DKK PLN THB IDR CZK TRY HUF CLP PHP MYR RON RUB COP PEN ARS BGN NGN ISK VND PKR BDT UAH KES RSD ALL BAM MKD MDL BYN LKR NPR MVR AFN MMK KHR LAK MNT BND MOP KZT UZS KGS TJS AZN GEL AMD ETB UGX TZS RWF GHS XOF XAF ZMW MUR DOP GTQ CRC UYU BOB'.split(
    ' ',
  );
export const frequencies: Frequency[] = ['weekly', 'biweekly', 'monthly', 'quarterly', 'yearly'];
export const filsToDecimal = (value: number) => (value / 1000).toFixed(3).replace(/\.?0+$/, '');
export function parseAmountToFils(input: string): number | null {
  const value = input
    .trim()
    .replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 1632))
    .replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 1776))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',')
    .replace(/[ \u00a0]/g, '');
  if (!/^(?:\d{1,3}(?:,\d{3})+|\d*)(?:\.\d{0,3})?$/.test(value) || !/\d/.test(value)) return null;
  const [whole, fraction = ''] = value.replace(/,/g, '').split('.');
  const amount = Number(whole) * 1000 + Number(fraction.padEnd(3, '0'));
  return Number.isSafeInteger(amount) && amount > 0 ? amount : null;
}
export function isIsoDate(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const time = Date.parse(s + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === s;
}
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
export const dayAfter = (s: string, days: number) =>
  new Date(Date.parse(s + 'T00:00:00Z') + days * 86400000).toISOString().slice(0, 10);
export function addMonths(s: string, months: number): string {
  const [y, m, d] = s.split('-').map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(
    Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0),
  ).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}
export function occurrence(anchor: string, frequency: Frequency, index: number): string {
  return frequency === 'weekly' || frequency === 'biweekly'
    ? dayAfter(anchor, index * (frequency === 'weekly' ? 7 : 14))
    : addMonths(anchor, index * { monthly: 1, quarterly: 3, yearly: 12 }[frequency]);
}
export function nextOccurrence(anchor: string, frequency: Frequency, from: string): string {
  if (anchor >= from) return anchor;
  let low = 0,
    high = 1;
  while (occurrence(anchor, frequency, high) < from) high *= 2;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (occurrence(anchor, frequency, mid) < from) low = mid + 1;
    else high = mid;
  }
  return occurrence(anchor, frequency, low);
}
export function periodRange(period: 'weekly' | 'monthly', at = today()): [string, string] {
  if (period === 'monthly')
    return [at.slice(0, 7) + '-01', dayAfter(addMonths(at.slice(0, 7) + '-01', 1), -1)];
  const start = dayAfter(at, -((new Date(at + 'T00:00:00Z').getUTCDay() + 6) % 7));
  return [start, dayAfter(start, 6)];
}
export const totals = (rows: Transaction[], from?: string, until?: string) =>
  rows
    .filter((t) => (!from || t.date >= from) && (!until || t.date <= until))
    .reduce(
      (a, t) => ({
        income: a.income + (t.type === 'income' ? t.amount_fils : 0),
        expense: a.expense + (t.type === 'expense' ? t.amount_fils : 0),
      }),
      { income: 0, expense: 0 },
    );
export const accountBalance = (account: Account, tables: Tables) =>
  account.opening_fils +
  tables.transactions
    .filter((t) => t.account_id === account.id)
    .reduce((n, t) => n + (t.type === 'income' ? t.amount_fils : -t.amount_fils), 0) +
  tables.transfers.reduce(
    (n, t) =>
      n +
      (t.to_account_id === account.id ? t.amount_fils : 0) -
      (t.from_account_id === account.id ? t.amount_fils : 0),
    0,
  );
export const categoryTreeIds = (category: Category, all: Category[]) => [
  category.id,
  ...all.filter((c) => c.parent_id === category.id).map((c) => c.id),
];
export const budgetSpent = (
  _budget: unknown,
  ids: number[],
  transactions: Transaction[],
  from: string,
  until: string,
) =>
  transactions
    .filter(
      (t) =>
        t.type === 'expense' &&
        ids.includes(t.category_id ?? -1) &&
        t.date >= from &&
        t.date <= until,
    )
    .reduce((n, t) => n + t.amount_fils, 0);
export function loanTotals(loan: Loan, transactions: Transaction[]) {
  const principalType = loan.direction === 'lent' ? 'expense' : 'income';
  const rows = transactions.filter((t) => t.loan_id === loan.id);
  const principal = rows
    .filter((t) => t.type === principalType)
    .reduce((n, t) => n + t.amount_fils, 0);
  const repaid = rows
    .filter((t) => t.type !== principalType)
    .reduce((n, t) => n + t.amount_fils, 0);
  return { principal, repaid, remaining: Math.max(0, principal - repaid) };
}
export const loanPosition = (loan: Loan, transactions: Transaction[]) =>
  loanTotals(loan, transactions).remaining;
export function circleTotals(circle: Circle, transactions: Transaction[]) {
  const { income: received, expense: paid } = totals(
    transactions.filter((t) => t.circle_id === circle.id),
  );
  const pot = circle.contribution_fils * circle.rounds,
    paidRounds = Math.min(circle.rounds, Math.floor(paid / circle.contribution_fils));
  return {
    paid,
    received,
    pot,
    paidRounds,
    remaining: Math.max(0, pot - paid),
    position: received - paid,
    nextRound: paidRounds < circle.rounds ? paidRounds + 1 : null,
    partial: paidRounds < circle.rounds ? paid % circle.contribution_fils : 0,
  };
}
export const circlePosition = (circle: Circle, transactions: Transaction[]) =>
  circleTotals(circle, transactions).position;
export function formatMoney(fils: number, currency: string, hidden = false) {
  if (hidden) return '•••';
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits;
  return `${currency} ${(fils / 1000).toLocaleString('en', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}
