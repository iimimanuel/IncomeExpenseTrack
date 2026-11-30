import { gcm } from '@noble/ciphers/aes';
import { pbkdf2Async } from '@noble/hashes/pbkdf2';
import { sha256 } from '@noble/hashes/sha256';
import { utf8ToBytes, bytesToUtf8 } from '@noble/ciphers/utils';
import { fromByteArray, toByteArray } from 'base64-js';
import type { Backup, Tables } from '../domain/models';
import { emptyTables, tableNames } from '../domain/models';
import { currencies, frequencies, isIsoDate, validForexAmount } from '../domain/finance';
import { categorizeInvestments, initialTables } from '../domain/defaults';
import { categorizeDeposits, validateDeposits } from '../domain/deposits';

type Row = Record<string, unknown>;
const columns: Record<keyof Tables, string> = {
  categories: 'id uid name type color parent_id purpose',
  merchants: 'id uid name',
  accounts: 'id uid name kind opening_fils closed currency',
  transactions:
    'id uid amount_fils deposit_ref deposit_closed forex_received_fils forex_currency investment_account_id investment_source_currency gotrade_usd_fils type date description merchant category_id account_id loan_id circle_id created_at',
  budgets: 'id uid category_id limit_fils period',
  recurring_expenses:
    'id uid description amount_fils frequency anchor_date type category_id merchant notes active account_id due_time reminder_days',
  loans: 'id uid direction person due_date note due_time reminder_days',
  circles:
    'id uid name contribution_fils rounds frequency start_date payout_round note due_time reminder_days',
  transfers: 'id uid from_account_id to_account_id amount_fils date note created_at',
};
const required: Record<keyof Tables, string> = {
  categories: 'id name type color',
  merchants: 'id name',
  accounts: 'id name kind',
  transactions: 'id amount_fils type date description',
  budgets: 'id category_id limit_fils',
  recurring_expenses: 'id description amount_fils frequency anchor_date',
  loans: 'id direction person',
  circles: 'id name contribution_fils rounds frequency start_date payout_round',
  transfers: 'id from_account_id to_account_id amount_fils date',
};
const integerFields =
  'id amount_fils deposit_closed forex_received_fils investment_account_id gotrade_usd_fils limit_fils category_id account_id loan_id circle_id parent_id from_account_id to_account_id opening_fils closed active due_time reminder_days contribution_fils rounds payout_round'.split(
    ' ',
  );
const fail = (message: string): never => {
  throw new Error(message);
};
function record(input: unknown): Row {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    return fail('Expected an object.');
  return input as Row;
}
function checkRow(table: keyof Tables, input: unknown): Row {
  const source = record(input),
    row: Row = {};
  for (const key of required[table].split(' '))
    if (source[key] === null || source[key] === undefined) fail(`${table}: missing ${key}.`);
  for (const key of columns[table].split(' ')) {
    const value = source[key];
    if (value === undefined) continue;
    if (
      value !== null &&
      (integerFields.includes(key) ? !Number.isSafeInteger(value) : typeof value !== 'string')
    )
      fail(`${table}: invalid ${key}.`);
    row[key] = value;
  }
  for (const key of ['date', 'anchor_date', 'due_date', 'start_date'])
    if (row[key] != null && !isIsoDate(row[key])) fail(`${table}: invalid calendar date.`);
  if (
    row.gotrade_usd_fils != null &&
    row.forex_received_fils == null &&
    row.forex_currency == null
  ) {
    row.forex_received_fils = row.gotrade_usd_fils;
    row.forex_currency = 'USD';
  }
  delete row.gotrade_usd_fils;
  for (const key of ['amount_fils', 'limit_fils', 'contribution_fils'])
    if (row[key] != null && Number(row[key]) <= 0) fail(`${table}: amount must be positive.`);
  for (const key of ['name', 'person'])
    if (row[key] != null && !String(row[key]).trim()) fail(`${table}: ${key} is blank.`);
  if (row.type != null && !['income', 'expense'].includes(String(row.type)))
    fail('Invalid transaction type.');
  if (row.color != null && !/^#[\da-f]{6}$/i.test(String(row.color)))
    fail('Invalid category color.');
  if (
    row.kind != null &&
    !['cash', 'bank', 'savings', 'card', 'ewallet', 'investment'].includes(String(row.kind))
  )
    fail('Invalid account kind.');
  if (row.direction != null && !['lent', 'borrowed'].includes(String(row.direction)))
    fail('Invalid loan direction.');
  if (
    row.frequency != null &&
    !(table === 'circles' ? frequencies.slice(0, 3) : frequencies).includes(row.frequency as never)
  )
    fail('Invalid frequency.');
  if (row.period != null && !['weekly', 'monthly'].includes(String(row.period)))
    fail('Invalid budget period.');
  if (row.purpose != null && row.purpose !== 'time-deposit') fail('Invalid category purpose.');
  for (const key of ['closed', 'active', 'deposit_closed'])
    if (row[key] != null && row[key] !== 0 && row[key] !== 1) fail(`Invalid ${key}.`);
  if (row.due_time != null && (Number(row.due_time) < 0 || Number(row.due_time) > 1439))
    fail('Invalid due time.');
  if (row.reminder_days != null && ![0, 1, 3, 7].includes(Number(row.reminder_days)))
    fail('Invalid reminder.');
  if (
    table === 'circles' &&
    (Number(row.rounds) < 1 ||
      Number(row.rounds) > 120 ||
      Number(row.payout_round) < 1 ||
      Number(row.payout_round) > Number(row.rounds) ||
      !Number.isSafeInteger(Number(row.rounds) * Number(row.contribution_fils)))
  )
    fail('Invalid circle schedule.');
  return row;
}
export function makeBackup(tables: Tables, currency: string): Backup {
  return {
    format: 'pocketsense-backup',
    version:
      tables.transactions.some((t) => t.deposit_ref || t.deposit_closed != null) ||
      tables.categories.some((c) => c.purpose)
        ? 6
        : 5,
    exported_at: new Date().toISOString(),
    currency,
    tables,
  };
}
export function parseBackup(plain: string): Backup {
  let doc: Row;
  try {
    doc = record(JSON.parse(plain));
  } catch {
    return fail('Backup is not valid JSON.');
  }
  if (
    doc.format !== 'pocketsense-backup' ||
    !Number.isInteger(doc.version) ||
    Number(doc.version) < 1 ||
    Number(doc.version) > 6
  )
    fail('Unsupported Pocket Sense backup version.');
  if (!currencies.includes(String(doc.currency))) fail('Unsupported currency.');
  const input = record(doc.tables),
    tables = emptyTables();
  for (const table of tableNames) {
    const list = input[table] ?? [];
    if (!Array.isArray(list)) fail(`${table} must be an array.`);
    const rows = (list as unknown[]).map((row) => checkRow(table, row));
    if (new Set(rows.map((r) => r.id)).size !== rows.length) fail(`Duplicate ID in ${table}.`);
    const uids = rows.filter((r) => r.uid != null).map((r) => r.uid);
    if (new Set(uids).size !== uids.length) fail(`Duplicate UID in ${table}.`);
    if (
      ['categories', 'merchants'].includes(table) &&
      new Set(rows.map((r) => String(r.name).toLowerCase())).size !== rows.length
    )
      fail(`Duplicate name in ${table}.`);
    (tables as unknown as Record<string, unknown>)[table] = rows;
  }
  if (!tables.accounts.length) {
    tables.accounts = emptyTables().accounts;
    for (const row of [...tables.transactions, ...tables.recurring_expenses]) row.account_id ??= 1;
  }
  for (const a of tables.accounts) {
    a.opening_fils ??= 0;
    a.closed ??= 0;
    if (a.kind === 'investment' && !currencies.includes(a.currency ?? ''))
      fail('Choose a supported investment account currency.');
  }
  const regularAccounts = tables.accounts.filter((a) => a.kind !== 'investment');
  const defaultAccount = regularAccounts.find((a) => !a.closed) ?? regularAccounts[0];
  if (!defaultAccount) throw new Error('Keep at least one spending account.');
  defaultAccount.closed = 0;
  for (const row of [...tables.transactions, ...tables.recurring_expenses])
    row.account_id ??= defaultAccount.id;
  for (const r of tables.recurring_expenses) {
    r.type ??= 'expense';
    r.active ??= 1;
    r.due_time ??= 540;
  }
  for (const b of tables.budgets) b.period ??= 'monthly';
  // Upstream promotes orphan/deep subcategories instead of creating a third level.
  const topIds = new Set(tables.categories.filter((c) => c.parent_id == null).map((c) => c.id));
  for (const c of tables.categories)
    if (c.parent_id != null) {
      const parent = tables.categories.find((p) => p.id === c.parent_id);
      if (!parent || !topIds.has(parent.id) || parent.id === c.id) c.parent_id = null;
      else c.type = parent.type;
    }
  const ref = (id: number | null | undefined, table: keyof Tables, mandatory = false) => {
    if (id == null) {
      if (mandatory) fail(`Missing reference to ${table}.`);
      return;
    }
    if (!tables[table].some((r) => r.id === id)) fail(`Broken reference to ${table}.`);
  };
  for (const t of [...tables.transactions, ...tables.recurring_expenses]) {
    ref(t.account_id, 'accounts', true);
    if (tables.accounts.find((a) => a.id === t.account_id)?.kind === 'investment')
      fail('Choose a spending account for the source.');
    ref(t.category_id, 'categories');
    if (
      tables.categories.find((c) => c.id === t.category_id)?.purpose === 'time-deposit' &&
      !('deposit_ref' in t && t.deposit_ref)
    )
      fail(
        'Time deposit category requires a deposit reference. Choose Time deposit treatment in the transaction editor.',
      );
  }
  for (const t of tables.transactions) {
    ref(t.loan_id, 'loans');
    ref(t.circle_id, 'circles');
    if (
      t.forex_received_fils != null ||
      t.forex_currency != null ||
      t.investment_account_id != null ||
      t.investment_source_currency != null
    ) {
      if (doc.currency !== (t.investment_source_currency ?? 'IDR'))
        fail(
          `Investment contributions require ${t.investment_source_currency ?? 'IDR'} as the spending currency.`,
        );
      if (t.type !== 'expense' || t.loan_id != null || t.circle_id != null)
        fail('Forex conversions must be a standalone account debit.');
      if (!validForexAmount(t.forex_currency ?? '', t.forex_received_fils ?? 0))
        fail('Enter a valid destination currency and received amount.');
      if (t.investment_account_id != null) {
        const destination = tables.accounts.find((a) => a.id === t.investment_account_id);
        if (destination?.kind !== 'investment' || destination.currency !== t.forex_currency)
          fail('Choose an investment account with the matching currency.');
      }
      if (t.forex_currency === doc.currency && t.amount_fils !== t.forex_received_fils)
        fail('Amounts must match when both accounts use the same currency.');
    }
  }
  for (const b of tables.budgets) {
    ref(b.category_id, 'categories', true);
    if (
      tables.categories.find((c) => c.id === b.category_id)?.type !== 'expense' ||
      tables.categories.find((c) => c.id === b.category_id)?.purpose === 'time-deposit'
    )
      fail('A budget requires an expense category.');
  }
  for (const t of tables.transfers) {
    ref(t.from_account_id, 'accounts', true);
    ref(t.to_account_id, 'accounts', true);
    if (
      tables.accounts.some(
        (a) => a.kind === 'investment' && (a.id === t.from_account_id || a.id === t.to_account_id),
      )
    )
      fail('Use an investment contribution to fund an investment account.');
    if (t.from_account_id === t.to_account_id) fail('A transfer needs different accounts.');
  }
  const added = initialTables().categories.filter(
    (c) =>
      (Number(doc.version) < 2 && c.uid?.startsWith('default:loans')) ||
      (Number(doc.version) < 4 && c.uid?.startsWith('default:circle')),
  );
  for (const cat of added)
    if (
      !tables.categories.some(
        (c) => c.uid === cat.uid || c.name.toLowerCase() === cat.name.toLowerCase(),
      )
    )
      tables.categories.push({
        ...cat,
        id: tables.categories.reduce((max, c) => Math.max(max, c.id), 0) + 1,
      });
  validateDeposits(tables);
  categorizeDeposits(tables);
  categorizeInvestments(tables);
  return {
    format: 'pocketsense-backup',
    version: Number(doc.version),
    currency: String(doc.currency),
    exported_at: typeof doc.exported_at === 'string' ? doc.exported_at : new Date().toISOString(),
    tables,
  };
}
export async function encryptBackup(
  backup: Backup,
  password: string,
  random: (n: number) => Uint8Array,
): Promise<string> {
  if (!password) fail('Enter a backup password.');
  const salt = random(16),
    nonce = random(12);
  const key = await pbkdf2Async(sha256, utf8ToBytes(password), salt, { c: 200000, dkLen: 32 });
  try {
    return JSON.stringify({
      format: 'pocketsense-backup-encrypted',
      version: 1,
      kdf: 'pbkdf2-sha256',
      iterations: 200000,
      salt: fromByteArray(salt),
      nonce: fromByteArray(nonce),
      data: fromByteArray(gcm(key, nonce).encrypt(utf8ToBytes(JSON.stringify(backup)))),
    });
  } finally {
    key.fill(0);
  }
}
export async function decryptBackup(serialized: string, password: string): Promise<Backup> {
  let doc: Row;
  try {
    doc = record(JSON.parse(serialized));
  } catch {
    return fail('Backup is not valid JSON.');
  }
  if (doc.format !== 'pocketsense-backup-encrypted') return parseBackup(serialized);
  if (
    doc.version !== 1 ||
    doc.kdf !== 'pbkdf2-sha256' ||
    !Number.isInteger(doc.iterations) ||
    Number(doc.iterations) < 1 ||
    Number(doc.iterations) > 2000000
  )
    fail('Unsupported encrypted backup.');
  let plaintext: string;
  try {
    const salt = toByteArray(String(doc.salt)),
      nonce = toByteArray(String(doc.nonce)),
      data = toByteArray(String(doc.data));
    if (salt.length !== 16 || nonce.length !== 12 || data.length < 16)
      fail('Invalid encryption envelope.');
    const key = await pbkdf2Async(sha256, utf8ToBytes(password), salt, {
      c: Number(doc.iterations),
      dkLen: 32,
    });
    try {
      plaintext = bytesToUtf8(gcm(key, nonce).decrypt(data));
    } finally {
      key.fill(0);
    }
  } catch {
    return fail('Wrong password or damaged encrypted backup.');
  }
  return parseBackup(plaintext);
}
