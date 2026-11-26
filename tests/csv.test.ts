import { describe, expect, it } from 'vitest';
import { exportTransactionsCsv, previewTransactionCsv } from '../src/data/csv';
import { emptyTables } from '../src/domain/models';

describe('transaction CSV', () => {
  it('uses upstream header layout and previews duplicate rows', () => {
    const tables = emptyTables();
    tables.transactions.push({
      id: 1,
      amount_fils: 2750,
      type: 'expense',
      date: '2026-11-01',
      description: 'Coffee',
      account_id: 1,
    });
    expect(exportTransactionsCsv(tables)).toContain(
      'date,type,amount,description,category,merchant,account',
    );
    const rows = previewTransactionCsv(
      'date,type,amount,description\n2026-11-01,expense,2.75,Coffee\n2026-11-02,income,12,Salary',
      tables,
      1,
    );
    expect(rows.map((r) => r.state)).toEqual(['duplicate', 'new']);
  });
});
