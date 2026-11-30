import type { Category, Tables, Transaction } from '../domain/models';
import { newId } from '../domain/models';
import {
  filsToDecimal,
  isForexConversion,
  isIsoDate,
  parseAmountToFils,
  validForexAmount,
} from '../domain/finance';
import { addTransaction } from '../domain/actions';

export type CsvKind = 'transactions' | 'categories' | 'merchants';
export type CsvRowResult = {
  row: number;
  state: 'new' | 'duplicate' | 'rejected';
  label: string;
  reason?: string;
  transaction?: Transaction;
  category?: Category;
  merchant?: { id: number; name: string };
};
const escape = (value: string) =>
  /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
export function parseCsv(source: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [],
    field = '',
    quoted = false,
    closed = false;
  source = source.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (quoted) {
      if (c === '"' && source[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
        closed = true;
      } else field += c;
      continue;
    }
    if (c === '"') {
      if (field || closed) throw new Error('Malformed CSV quoting.');
      quoted = true;
      continue;
    }
    if (c === ',' || c === '\n' || c === '\r') {
      row.push(field);
      field = '';
      closed = false;
      if (c !== ',') {
        if (row.some((x) => x.length)) rows.push(row);
        row = [];
        if (c === '\r' && source[i + 1] === '\n') i++;
      }
      continue;
    }
    if (closed) throw new Error('Unexpected text after a quoted CSV field.');
    field += c;
  }
  if (quoted) throw new Error('Unclosed CSV quote.');
  if (field || closed || row.length) {
    row.push(field);
    if (row.some((x) => x.length)) rows.push(row);
  }
  return rows;
}
export function exportCsv(t: Tables, kind: CsvKind): string {
  let rows: string[][];
  const includesForex = kind === 'transactions' && t.transactions.some(isForexConversion);
  const includesDeposits = kind === 'transactions' && t.transactions.some((r) => r.deposit_ref);
  if (kind === 'transactions')
    rows = [
      [
        'date',
        'type',
        'amount',
        'description',
        'category',
        'merchant',
        'account',
        ...(includesDeposits ? ['deposit_ref', 'deposit_closed'] : []),
        ...(includesForex
          ? ['forex_currency', 'forex_received', 'investment_account', 'investment_source_currency']
          : []),
      ],
      ...t.transactions.map((r) => [
        r.date,
        r.type,
        filsToDecimal(r.amount_fils),
        r.description,
        t.categories.find((c) => c.id === r.category_id)?.name ?? '',
        r.merchant ?? '',
        t.accounts.find((a) => a.id === r.account_id)?.name ?? '',
        ...(includesDeposits
          ? [r.deposit_ref ?? '', r.deposit_closed == null ? '' : String(r.deposit_closed)]
          : []),
        ...(includesForex
          ? [
              r.forex_currency ?? '',
              r.forex_received_fils == null ? '' : filsToDecimal(r.forex_received_fils),
              t.accounts.find((a) => a.id === r.investment_account_id)?.name ?? '',
              r.investment_source_currency ?? '',
            ]
          : []),
      ]),
    ];
  else if (kind === 'categories')
    rows = [
      ['name', 'type', 'color', 'parent'],
      ...t.categories.map((c) => [
        c.name,
        c.type,
        c.color,
        t.categories.find((p) => p.id === c.parent_id)?.name ?? '',
      ]),
    ];
  else rows = [['name'], ...t.merchants.map((m) => [m.name])];
  return '\uFEFF' + rows.map((r) => r.map(escape).join(',')).join('\r\n');
}
export const exportTransactionsCsv = (t: Tables) => exportCsv(t, 'transactions');
export function previewCsv(
  source: string,
  t: Tables,
  kind: CsvKind,
  defaultAccountId: number,
  currency?: string,
): CsvRowResult[] {
  const [head, ...rows] = parseCsv(source);
  if (!head) throw new Error('CSV is empty.');
  const header = head.map((x) => x.trim().toLowerCase());
  if (new Set(header).size !== header.length) throw new Error('Duplicate CSV column.');
  for (const name of kind === 'transactions'
    ? ['date', 'type', 'amount', 'description']
    : kind === 'categories'
      ? ['name', 'type']
      : ['name'])
    if (!header.includes(name)) throw new Error(`Missing ${name} column.`);
  const get = (row: string[], key: string) => row[header.indexOf(key)] ?? '';
  const seenNames = new Set(
    (kind === 'categories' ? t.categories : t.merchants).map((r) => r.name.toLowerCase()),
  );
  const results: CsvRowResult[] = rows.map((r, i) => {
    const label = get(r, kind === 'transactions' ? 'description' : 'name');
    const base = { row: i + 2, label };
    const bad = (reason: string): CsvRowResult => ({ ...base, state: 'rejected', reason });
    if (r.length !== head.length) return bad('Column count differs from header.');
    if (kind === 'transactions') {
      const date = get(r, 'date').trim(),
        type = get(r, 'type').trim().toLowerCase(),
        amount = parseAmountToFils(get(r, 'amount'));
      if (!isIsoDate(date)) return bad('Date must be a real yyyy-MM-dd day.');
      if (!['income', 'expense'].includes(type)) return bad('Type must be income or expense.');
      if (amount === null) return bad('Use a positive amount with at most 3 decimal places.');
      const legacyUsd = get(r, 'gotrade_usd').trim();
      const target = get(r, 'forex_currency').trim().toUpperCase() || (legacyUsd ? 'USD' : '');
      const receivedText = get(r, 'forex_received').trim() || legacyUsd;
      const received = receivedText ? parseAmountToFils(receivedText) : undefined;
      const destinationName = get(r, 'investment_account').trim().toLowerCase();
      const sourceCurrency = get(r, 'investment_source_currency').trim().toUpperCase();
      const investment = Boolean(target || receivedText || destinationName || sourceCurrency);
      const depositRef = get(r, 'deposit_ref').trim();
      const depositClosed = get(r, 'deposit_closed').trim();
      if (
        depositRef.length > 120 ||
        (depositClosed && !['0', '1'].includes(depositClosed)) ||
        (depositClosed && !depositRef) ||
        (depositRef && investment) ||
        (depositClosed === '1' && type !== 'income')
      )
        return bad(
          'Invalid time deposit reference, closing flag, or conflicting investment fields.',
        );
      const destination = t.accounts.find(
        (a) => a.kind === 'investment' && a.name.toLowerCase() === destinationName,
      );
      if (investment && (currency !== (sourceCurrency || 'IDR') || type !== 'expense'))
        return bad('Investment contributions must be debits in the spending currency.');
      if (investment && !validForexAmount(target, received ?? 0))
        return bad('Enter a valid investment currency and received amount.');
      if (destinationName && destination?.currency !== target)
        return bad('Add the matching investment account before importing this row.');
      if (investment && target === currency && received !== amount)
        return bad('Amounts must match when both accounts use the same currency.');
      if (
        t.transactions.some(
          (x) =>
            x.date === date &&
            x.type === type &&
            x.amount_fils === amount &&
            (x.deposit_ref ?? '') === depositRef &&
            (x.deposit_closed ?? 0) === (depositClosed === '1' ? 1 : 0) &&
            x.description === label,
        )
      )
        return { ...base, state: 'duplicate' };
      const category = t.categories.find(
        (c) => c.type === type && c.name.toLowerCase() === get(r, 'category').trim().toLowerCase(),
      );
      const account = t.accounts.find(
        (a) => a.name.toLowerCase() === get(r, 'account').trim().toLowerCase(),
      );
      if (account?.kind === 'investment') return bad('Choose a spending account as the source.');
      return {
        ...base,
        state: 'new',
        transaction: {
          id: newId(t.transactions) + i,
          date,
          type: type as Transaction['type'],
          amount_fils: amount,
          ...(depositRef
            ? {
                deposit_ref: depositRef,
                deposit_closed: depositClosed === '1' ? (1 as const) : (0 as const),
              }
            : {}),
          ...(received == null
            ? {}
            : {
                forex_currency: target,
                forex_received_fils: received,
                investment_account_id: destination?.id,
                investment_source_currency: sourceCurrency || undefined,
              }),
          description: label,
          category_id: category?.id,
          merchant: get(r, 'merchant').trim() || undefined,
          account_id: account?.id ?? defaultAccountId,
        },
      };
    }
    const name = label.trim();
    if (!name) return bad('Name is required.');
    if (seenNames.has(name.toLowerCase())) return { ...base, state: 'duplicate' };
    if (kind === 'merchants') {
      seenNames.add(name.toLowerCase());
      return { ...base, state: 'new', merchant: { id: newId(t.merchants) + i, name } };
    }
    const type = get(r, 'type').trim().toLowerCase(),
      color = get(r, 'color').trim() || '#64748b';
    if (!['income', 'expense'].includes(type) || !/^#[a-f\d]{6}$/i.test(color))
      return bad('Invalid category type or #rrggbb color.');
    seenNames.add(name.toLowerCase());
    return {
      ...base,
      state: 'new',
      category: { id: newId(t.categories) + i, name, type: type as Category['type'], color },
    };
  });
  if (kind === 'categories')
    for (const result of results) {
      if (!result.category) continue;
      const parentName = get(rows[result.row - 2], 'parent').trim();
      if (!parentName) continue;
      const existing = t.categories.find((c) => c.name.toLowerCase() === parentName.toLowerCase());
      const inFile = results.find(
        (r) => r.category?.name.toLowerCase() === parentName.toLowerCase(),
      );
      const parent = existing ?? inFile?.category;
      const nested = inFile && get(rows[inFile.row - 2], 'parent').trim();
      if (
        !parent ||
        parent.parent_id != null ||
        nested ||
        parent.type !== result.category.type ||
        parent.id === result.category.id
      ) {
        result.state = 'rejected';
        result.reason = 'Parent must be a main category of the same type.';
      } else result.category.parent_id = parent.id;
    }
  return results;
}
export const previewTransactionCsv = (s: string, t: Tables, defaultId: number) =>
  previewCsv(s, t, 'transactions', defaultId);
export function applyCsv(t: Tables, rows: CsvRowResult[]): Tables {
  let next = { ...t, categories: [...t.categories], merchants: [...t.merchants] };
  for (const row of rows.filter((r) => r.state === 'new')) {
    if (row.transaction) next = addTransaction(next, row.transaction);
    if (row.category) next.categories.push(row.category);
    if (row.merchant) next.merchants.push(row.merchant);
  }
  return next;
}
