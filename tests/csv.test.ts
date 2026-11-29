import { describe, expect, it } from 'vitest';
import { exportTransactionsCsv, previewCsv, previewTransactionCsv } from '../src/data/csv';
import { emptyTables } from '../src/domain/models';

describe('transaction CSV', () => {
  it('links an imported contribution to the named investment account and its currency', () => {
    const tables = emptyTables();
    tables.accounts.push({
      id: 2,
      name: 'USD Investment',
      kind: 'investment',
      currency: 'USD',
      opening_fils: 0,
    });
    const csv = [
      'date,type,amount,description,account,investment_account,investment_source_currency,forex_currency,forex_received',
      '2026-11-29,expense,1500000,Investment transfer,Cash,USD Investment,IDR,USD,95.25',
    ].join('\n');
    const [row] = previewCsv(csv, tables, 'transactions', 1, 'IDR');
    expect(row.state).toBe('new');
    expect(row.transaction).toMatchObject({
      account_id: 1,
      investment_account_id: 2,
      investment_source_currency: 'IDR',
      forex_currency: 'USD',
      forex_received_fils: 95_250,
    });
    expect(previewCsv(csv, emptyTables(), 'transactions', 1, 'IDR')[0].state).toBe('rejected');
  });
  it('round-trips Forex amounts and currency for IDR records', () => {
    const tables = emptyTables();
    tables.transactions.push({
      id: 1,
      amount_fils: 1_500_000_000,
      forex_currency: 'EUR',
      forex_received_fils: 95_250,
      type: 'expense',
      account_id: 1,
      date: '2026-11-01',
      description: 'Forex conversion',
    });
    const csv = exportTransactionsCsv(tables);
    expect(previewCsv(csv, emptyTables(), 'transactions', 1, 'IDR')[0].transaction).toMatchObject({
      amount_fils: 1_500_000_000,
      forex_currency: 'EUR',
      forex_received_fils: 95_250,
    });
    expect(previewCsv(csv, emptyTables(), 'transactions', 1, 'USD')[0].state).toBe('rejected');
  });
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
