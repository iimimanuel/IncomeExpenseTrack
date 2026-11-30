import { describe, expect, it } from 'vitest';
import { emptyTables } from '../src/domain/models';
import { makeBackup } from '../src/data/backup';
import { duplicateEntry, validateEdit } from '../desktop/data';

const transaction = {
  id: 1,
  uid: 'original',
  type: 'expense' as const,
  amount_fils: 100000,
  date: '2026-11-01',
  description: 'Purchase',
  account_id: 1,
};
describe('desktop transaction edits', () => {
  it('preserves unrelated tables and registers a new merchant', () => {
    const tables = emptyTables();
    tables.recurring_expenses = [
      {
        id: 1,
        description: 'Rent',
        amount_fils: 10000,
        frequency: 'monthly',
        anchor_date: '2026-01-01',
        account_id: 1,
      },
    ];
    const doc = makeBackup(tables, 'USD');
    const result = validateEdit(doc, [{ ...transaction, merchant: 'New shop' }]);
    expect(result.tables.recurring_expenses[0].description).toBe('Rent');
    expect(result.tables.merchants[0].name).toBe('New shop');
    expect(doc.tables.transactions).toEqual([]);
    expect(doc.tables.merchants).toEqual([]);
  });
  it('rejects mismatched categories in bulk updates', () => {
    const tables = emptyTables();
    tables.categories = [{ id: 1, name: 'Salary', type: 'income', color: '#123456' }];
    expect(() =>
      validateEdit(makeBackup(tables, 'USD'), [{ ...transaction, category_id: 1 }]),
    ).toThrow('category must match');
  });
  it('rejects edited repayment exceeding principal', () => {
    const tables = emptyTables();
    tables.loans = [{ id: 1, direction: 'lent', person: 'Sam' }];
    tables.transactions = [
      { ...transaction, loan_id: 1 },
      { ...transaction, id: 2, uid: 'repayment', type: 'income', amount_fils: 50000, loan_id: 1 },
    ];
    expect(() =>
      validateEdit(
        makeBackup(tables, 'USD'),
        tables.transactions.map((t) => (t.id === 2 ? { ...t, amount_fils: 150000 } : t)),
      ),
    ).toThrow('repayments cannot exceed');
  });
  it('duplicates without reusing identity and keeps investment metadata', () => {
    const result = duplicateEntry(
      {
        ...transaction,
        forex_currency: 'EUR',
        forex_received_fils: 90000,
        investment_account_id: 2,
      },
      3,
      '2026-11-30',
    );
    expect(result.id).toBe(3);
    expect(result.uid).toBeUndefined();
    expect(result.date).toBe('2026-11-30');
    expect(result.investment_account_id).toBe(2);
  });
  it('blocks duplicating linked loan payments', () => {
    expect(() => duplicateEntry({ ...transaction, loan_id: 1 }, 3, '2026-11-30')).toThrow(
      'cannot be duplicated',
    );
  });
});
