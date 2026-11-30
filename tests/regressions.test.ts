import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { randomBytes, createCipheriv, pbkdf2Sync } from 'node:crypto';
import { initialTables } from '../src/domain/defaults';
import { emptyTables, newId } from '../src/domain/models';
import {
  accountBalance,
  addMonths,
  dayAfter,
  isIsoDate,
  nextOccurrence,
  periodRange,
  parseAmountToFils,
  circleTotals,
  loanTotals,
  formatMoney,
} from '../src/domain/finance';
import {
  addTransaction,
  closeAccount,
  deleteAccount,
  deleteCategory,
  loanEntry,
  circleEntry,
  renameMerchant,
} from '../src/domain/actions';
import { makeBackup, parseBackup, decryptBackup } from '../src/data/backup';
import { applyCsv, previewCsv, exportCsv, parseCsv } from '../src/data/csv';

describe('calendar and money regressions', () => {
  it('rejects rollover dates and accepts leap dates', () => {
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2024-02-29')).toBe(true);
    expect(isIsoDate('2026-13-01')).toBe(false);
  });
  it('keeps recurring month-end anchors across short months', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(nextOccurrence('2026-01-31', 'monthly', '2026-03-01')).toBe('2026-03-31');
    expect(nextOccurrence('2024-02-29', 'yearly', '2025-02-01')).toBe('2025-02-28');
  });
  it('uses Monday to Sunday for weekly budgets', () => {
    expect(periodRange('weekly', '2026-11-29')).toEqual(['2026-11-23', '2026-11-29']);
  });
  it('accepts Arabic digits and rejects malformed decimal commas', () => {
    expect(parseAmountToFils('١٢٫٥')).toBe(12500);
    expect(parseAmountToFils('12,5')).toBeNull();
    expect(parseAmountToFils('1.2345')).toBeNull();
    expect(parseAmountToFils('99999999999999999')).toBeNull();
  });
  it('masks signs and formats currency precision', () => {
    expect(formatMoney(-1200, 'JOD', true)).toBe('•••');
    expect(formatMoney(1250, 'JOD')).toBe('JOD 1.250');
    expect(formatMoney(1250, 'USD')).toBe('USD 1.25');
    expect(formatMoney(1250000, 'JPY')).toBe('JPY 1,250');
  });
});
describe('account and linked entry behavior', () => {
  function example() {
    const t = emptyTables();
    t.accounts.push({ id: 2, name: 'Bank', kind: 'bank', opening_fils: 50000 });
    return addTransaction(t, {
      amount_fils: 10000,
      date: '2026-11-01',
      description: 'Salary',
      type: 'income',
      account_id: 1,
    });
  }
  it('moves balance when closing but preserves transaction history', () => {
    const t = closeAccount(example(), 1, 2);
    expect(accountBalance(t.accounts[0], t)).toBe(0);
    expect(accountBalance(t.accounts[1], t)).toBe(60000);
    expect(t.transactions[0].account_id).toBe(1);
  });
  it('moves history and opening balance on delete without double counting transfers', () => {
    const t = deleteAccount(closeAccount(example(), 1, 2), 1, 2);
    expect(t.accounts).toHaveLength(1);
    expect(accountBalance(t.accounts[0], t)).toBe(60000);
    expect(t.transactions[0].account_id).toBe(2);
    expect(t.transfers).toHaveLength(0);
  });
  it('refuses deleting the last account', () =>
    expect(() => deleteAccount(emptyTables(), 1, 1)).toThrow());
  it('supports negative account balances when closing', () => {
    const t = example();
    t.accounts[0].opening_fils = -30000;
    const c = closeAccount(t, 1, 2);
    expect(accountBalance(c.accounts[0], c)).toBe(0);
    expect(accountBalance(c.accounts[1], c)).toBe(30000);
  });
  it('accounts for loan principal, partial repayment and prevents overpayment', () => {
    let t = initialTables();
    const loan = { id: 1, person: 'Sam', direction: 'lent' as const };
    t.loans.push(loan);
    t = loanEntry(t, loan, 100000, '2026-11-01', 1, false);
    t = loanEntry(t, loan, 20000, '2026-11-02', 1, true);
    expect(loanTotals(loan, t.transactions)).toEqual({
      principal: 100000,
      repaid: 20000,
      remaining: 80000,
    });
    expect(() => loanEntry(t, loan, 90000, '2026-11-03', 1, true)).toThrow();
    expect(accountBalance(t.accounts[0], t)).toBe(-80000);
  });
  it('tracks circle partial rounds and payout position', () => {
    let t = initialTables();
    const c = {
      id: 1,
      name: 'Family',
      contribution_fils: 100000,
      rounds: 4,
      frequency: 'monthly' as const,
      start_date: '2026-01-31',
      payout_round: 2,
    };
    t.circles.push(c);
    t = circleEntry(t, c, 150000, '2026-01-31', 1, false);
    t = circleEntry(t, c, 400000, '2026-02-28', 1, true);
    const s = circleTotals(c, t.transactions);
    expect(s.paidRounds).toBe(1);
    expect(s.partial).toBe(50000);
    expect(s.position).toBe(250000);
    expect(() => circleEntry(t, c, 1, '2026-03-01', 1, true)).toThrow();
  });
  it('removes category references and budgets while promoting children', () => {
    let t = initialTables();
    t.budgets = [{ id: 1, category_id: 4, limit_fils: 1000 }];
    t = addTransaction(t, {
      type: 'expense',
      amount_fils: 10,
      date: '2026-01-01',
      description: 'fuel',
      category_id: 4,
      account_id: 1,
    });
    const next = deleteCategory(t, 4);
    expect(next.transactions[0].category_id).toBeNull();
    expect(next.budgets).toHaveLength(0);
    expect(next.categories.find((c) => c.name === 'Fuel')?.parent_id).toBeNull();
  });
  it('renames merchant references in historical and recurring records', () => {
    let t = initialTables();
    t = addTransaction(t, {
      type: 'expense',
      amount_fils: 1,
      date: '2026-01-01',
      description: 'tea',
      merchant: 'Old shop',
      account_id: 1,
    });
    const n = renameMerchant(t, t.merchants[0].id, 'New shop');
    expect(n.transactions[0].merchant).toBe('New shop');
  });
});
describe('CSV interchange', () => {
  it('gives identical new rows separate IDs but skips existing entries', () => {
    const source =
      'date,type,amount,description\n2026-01-01,expense,1,Coffee\n2026-01-01,expense,1,Coffee';
    const t = emptyTables();
    const preview = previewCsv(source, t, 'transactions', 1);
    const imported = applyCsv(t, preview);
    expect(new Set(imported.transactions.map((t) => t.id)).size).toBe(2);
    expect(previewCsv(source, imported, 'transactions', 1).map((r) => r.state)).toEqual([
      'duplicate',
      'duplicate',
    ]);
  });
  it('round-trips quoted multiline text, BOM and Arabic', () => {
    let t = emptyTables();
    t = addTransaction(t, {
      type: 'expense',
      amount_fils: 1250,
      date: '2026-01-01',
      description: 'قهوة, "iced"\nsecond line',
      account_id: 1,
    });
    const rows = previewCsv(exportCsv(t, 'transactions'), emptyTables(), 'transactions', 1);
    expect(rows[0].transaction?.description).toBe(t.transactions[0].description);
  });
  it('rejects malformed quotes', () => expect(() => parseCsv('name\n"unclosed')).toThrow());
  it('resolves category parents later in the file and rejects third levels', () => {
    const rows = previewCsv(
      'name,type,parent\nFuel,expense,Transport\nTransport,expense,\nPremium,expense,Fuel',
      emptyTables(),
      'categories',
      1,
    );
    expect(rows.map((r) => r.state)).toEqual(['new', 'new', 'rejected']);
    expect(rows[0].category?.parent_id).toBe(rows[1].category?.id);
  });
  it('rejects impossible dates before mutation', () => {
    const t = emptyTables();
    expect(
      previewCsv('date,type,amount,description\n2026-02-30,expense,1,bad', t, 'transactions', 1)[0]
        .state,
    ).toBe('rejected');
    expect(t.transactions).toHaveLength(0);
  });
});
describe('backup validation', () => {
  it('imports the unmodified upstream demo fixture', () => {
    const b = parseBackup(readFileSync('tests/fixtures/upstream-demo.json', 'utf8'));
    expect(b.tables.transactions.length).toBeGreaterThan(100);
  });
  it('rejects duplicate IDs, invalid amounts and broken foreign keys', () => {
    for (const mutate of [
      (b: any) => b.tables.accounts.push({ ...b.tables.accounts[0] }),
      (b: any) =>
        b.tables.transactions.push({
          id: 1,
          type: 'expense',
          date: '2026-01-01',
          description: 'x',
          amount_fils: -1,
        }),
      (b: any) =>
        b.tables.transactions.push({
          id: 1,
          type: 'expense',
          date: '2026-01-01',
          description: 'x',
          amount_fils: 1,
          category_id: 999,
        }),
    ]) {
      const b = makeBackup(emptyTables(), 'USD');
      mutate(b);
      expect(() => parseBackup(JSON.stringify(b))).toThrow();
    }
  });
  it('restores a legacy backup into Cash and ignores unknown fields', () => {
    const b = {
      format: 'pocketsense-backup',
      version: 1,
      currency: 'JOD',
      tables: {
        transactions: [
          {
            id: 1,
            type: 'expense',
            date: '2026-01-01',
            description: 'tea',
            amount_fils: 1000,
            unknown: 'ignored',
          },
        ],
      },
    };
    const restored = parseBackup(JSON.stringify(b));
    expect(restored.tables.transactions[0].account_id).toBe(1);
    expect(restored.tables.transactions[0]).not.toHaveProperty('unknown');
    expect(restored.tables.categories.some((c) => c.uid === 'default:loansPaid')).toBe(true);
  });
  it('rejects newer versions and unsupported currencies', () => {
    expect(() =>
      parseBackup(JSON.stringify({ ...makeBackup(emptyTables(), 'USD'), version: 7 })),
    ).toThrow();
    expect(() => parseBackup(JSON.stringify(makeBackup(emptyTables(), 'BAD')))).toThrow();
  });
  it('decrypts an independently generated upstream-format envelope', async () => {
    const salt = randomBytes(16),
      nonce = randomBytes(12),
      key = pbkdf2Sync('password', salt, 200000, 32, 'sha256');
    const cipher = createCipheriv('aes-256-gcm', key, nonce);
    const bytes = Buffer.concat([
      cipher.update(JSON.stringify(makeBackup(emptyTables(), 'JOD')), 'utf8'),
      cipher.final(),
      cipher.getAuthTag(),
    ]);
    const raw = JSON.stringify({
      format: 'pocketsense-backup-encrypted',
      version: 1,
      kdf: 'pbkdf2-sha256',
      iterations: 200000,
      salt: salt.toString('base64'),
      nonce: nonce.toString('base64'),
      data: bytes.toString('base64'),
    });
    expect((await decryptBackup(raw, 'password')).currency).toBe('JOD');
  });
});
