import { describe, expect, it } from 'vitest';
import { randomBytes } from 'node:crypto';
import { emptyTables, type Transaction } from '../src/domain/models';
import { accountBalance, budgetSpent, totals } from '../src/domain/finance';
import { depositGroups, reportingTransactions } from '../src/domain/deposits';
import { makeBackup, parseBackup, encryptBackup, decryptBackup } from '../src/data/backup';
import { applyCsv, exportCsv, previewCsv } from '../src/data/csv';
import { applyPhoneChanges } from '../src/connection/transactions';
import { revision } from '../src/connection/protocol';
import { monthlyExpenses } from '../src/ui/tabs/home/sections/spending-data';

const out: Transaction = {
  id: 1,
  type: 'expense',
  amount_fils: 1000000,
  date: '2026-10-01',
  description: 'Deposit placement',
  account_id: 1,
  deposit_ref: 'BCA November',
};
const returned: Transaction = {
  ...out,
  id: 2,
  type: 'income',
  amount_fils: 1050000,
  date: '2026-11-30',
  description: 'Maturity',
  deposit_closed: 1,
};
function backup(rows: Transaction[]) {
  const tables = emptyTables();
  tables.transactions = rows;
  return parseBackup(JSON.stringify(makeBackup(tables, 'USD')));
}
describe('category-linked time deposits', () => {
  it('counts only interest on closing date and still moves the account balance', () => {
    const b = backup([out, returned]);
    expect(totals(b.tables.transactions)).toEqual({ income: 50000, expense: 0, investment: 0 });
    expect(totals(b.tables.transactions, '2026-10-01', '2026-10-31').income).toBe(0);
    expect(totals(b.tables.transactions, '2026-11-01', '2026-11-30').income).toBe(50000);
    expect(accountBalance(b.tables.accounts[0], b.tables)).toBe(50000);
    expect(b.tables.transactions[0].category_id).toBe(b.tables.transactions[1].category_id);
    expect(b.tables.categories.find((c) => c.purpose === 'time-deposit')).toBeDefined();
  });
  it('keeps active placements and partial returns out of income/spending', () => {
    const rows = [out, { ...returned, amount_fils: 400000, deposit_closed: 0 as const }];
    expect(totals(rows)).toEqual({ income: 0, expense: 0, investment: 0 });
    expect(depositGroups(rows)[0].outstanding).toBe(600000);
    expect(monthlyExpenses(rows, '2026-10-01')).toEqual([]);
    expect(
      budgetSpent(
        null,
        [3],
        rows.map((t) => ({ ...t, category_id: 3 })),
        '2026-01-01',
        '2026-12-31',
      ),
    ).toBe(0);
  });
  it('recognizes no interest until final return, including excess partial receipts', () => {
    const rows = [out, { ...returned, deposit_closed: 0 as const }];
    expect(totals(rows).income).toBe(0);
    rows.push({ ...returned, id: 3, amount_fils: 10000 });
    expect(totals(rows).income).toBe(60000);
    expect(reportingTransactions(rows)).toHaveLength(1);
  });
  it('keeps separate references independent and handles a realized closing loss', () => {
    const rows = [out, returned, { ...out, id: 3, deposit_ref: 'Other deposit' }];
    expect(totals(rows).income).toBe(50000);
    expect(depositGroups(rows)).toHaveLength(2);
    expect(totals([out, { ...returned, amount_fils: 990000 }]).expense).toBe(10000);
  });
  it('rejects invalid closures, missing principal, and entries after closure', () => {
    expect(() => backup([returned])).toThrow('money out');
    expect(() => backup([out, returned, { ...returned, id: 3 }])).toThrow('more than one');
    expect(() => backup([out, { ...out, id: 2, deposit_closed: 1 }])).toThrow('final money-in');
    expect(() => backup([out, returned, { ...out, id: 3, date: '2026-12-01' }])).toThrow(
      'after its closing',
    );
    expect(() =>
      backup([{ ...out, forex_currency: 'USD', forex_received_fils: 1000000 }]),
    ).toThrow();
  });
  it('preserves metadata in v6 encrypted backups and PC changes', async () => {
    const b = backup([out, returned]);
    expect(makeBackup(b.tables, 'USD').version).toBe(6);
    const restored = await decryptBackup(
      await encryptBackup(makeBackup(b.tables, 'USD'), 'test', randomBytes),
      'test',
    );
    expect(restored.tables.transactions[1].deposit_closed).toBe(1);
    const saved = applyPhoneChanges(
      restored,
      revision(restored),
      restored.tables.transactions.map((t) => (t.id === 2 ? { ...t, amount_fils: 1060000 } : t)),
    );
    expect(totals(saved.tables.transactions).income).toBe(60000);
    expect(makeBackup(emptyTables(), 'USD').version).toBe(5);
  });
  it('round trips CSV without changing deposit accounting', () => {
    const b = backup([out, returned]);
    const target = emptyTables();
    const rows = previewCsv(exportCsv(b.tables, 'transactions'), target, 'transactions', 1, 'USD');
    expect(rows.every((r) => r.state === 'new')).toBe(true);
    const restored = backup(applyCsv(target, rows).transactions);
    expect(totals(restored.tables.transactions).income).toBe(50000);
    expect(restored.tables.transactions[0].deposit_ref).toBe(out.deposit_ref);
  });
});
