import type { Account, Category, Circle, Frequency, Loan, Tables, Transaction } from './models';
import { isDeposit, reportingTransactions } from './deposits';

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

export function formatAmountInput(input: string): string {
  const raw = input.replace(/[, \u00a0]/g, '');
  const parts = /^([+-]?)(\d*)(\.\d*)?$/.exec(raw);
  if (!parts) return input;
  const [, sign, whole, fraction = ''] = parts;
  return sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + fraction;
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
export function monthlyTrendRange(selectedMonth: string, currentDate: string, count: 6 | 12) {
  const year = selectedMonth.slice(0, 4);
  if (count === 12) {
    return { start: `${year}-01-01`, end: `${year}-12-01` };
  }

  const currentMonth = currentDate.slice(0, 7) + '-01';
  const earliestCurrentMonth = addMonths(currentMonth, -5);
  const anchor =
    !currentMonth.startsWith(year) ||
    selectedMonth < earliestCurrentMonth ||
    selectedMonth > currentMonth
      ? selectedMonth
      : currentMonth;
  const june = `${year}-06-01`;
  const end = anchor < june ? june : anchor;
  return { start: addMonths(end, -5), end };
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
export const isForexConversion = (
  entry: Transaction,
): entry is Transaction & { forex_currency: string; forex_received_fils: number } =>
  entry.forex_currency != null && entry.forex_received_fils != null;

export function validForexAmount(currency: string, amount: number) {
  return (
    currencies.includes(currency) &&
    Number.isSafeInteger(amount) &&
    amount > 0 &&
    amount % 10 ** Math.max(0, 3 - currencyFractionDigits(currency)) === 0
  );
}

const forexRate = new Intl.NumberFormat('en', { maximumFractionDigits: 6 });
export function formatForexRate(
  sent: number,
  received: number,
  currency: string,
  hidden: boolean,
  sourceCurrency = 'IDR',
) {
  return `1 ${currency} = ${sourceCurrency} ${hidden ? '•••' : forexRate.format(sent / received)}`;
}

export const totals = (rows: Transaction[], from?: string, until?: string) =>
  reportingTransactions(rows)
    .filter((t) => (!from || t.date >= from) && (!until || t.date <= until))
    .reduce(
      (a, t) => {
        const kind = isForexConversion(t) ? 'investment' : t.type;
        a[kind] += t.amount_fils;
        return a;
      },
      { income: 0, expense: 0, investment: 0 },
    );
export const accountBalance = (account: Account, tables: Tables) =>
  account.opening_fils +
  (account.kind === 'investment'
    ? tables.transactions.reduce(
        (sum, entry) =>
          sum + (entry.investment_account_id === account.id ? (entry.forex_received_fils ?? 0) : 0),
        0,
      )
    : 0) +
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
        !isForexConversion(t) &&
        !isDeposit(t) &&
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
const currencyFractionDigits = (currency: string) =>
  new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
    .maximumFractionDigits ?? 2;

export function formatMoney(fils: number, currency: string, hidden = false) {
  if (hidden) return '•••';
  const decimals = currencyFractionDigits(currency);
  return `${currency} ${(fils / 1000).toLocaleString('en', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}`;
}
