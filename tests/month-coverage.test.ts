import { describe, expect, it } from 'vitest';
import { monthCoverage, monthsInCoverageYear } from '../src/domain/month-coverage';
import type { Transaction, Transfer } from '../src/domain/models';

const entry = (date: string): Transaction => ({
  id: 1,
  date,
  type: 'expense',
  amount_fils: 1000,
  description: 'Sample entry',
});

const transfer = (date: string): Transfer => ({
  id: 1,
  date,
  amount_fils: 1000,
  from_account_id: 1,
  to_account_id: 2,
});

describe('month coverage', () => {
  it('starts at the earliest record, includes transfer-only months, and ends in the current month', () => {
    const coverage = monthCoverage(
      {
        transactions: [
          entry('2026-02-03'),
          entry('2025-11-20'),
          entry('2025-11-02'),
          entry('2026-05-01'),
        ],
        transfers: [transfer('2025-10-18'), transfer('2026-01-19')],
      },
      '2026-03-10',
    )!;

    expect(coverage).toMatchObject({
      firstMonth: '2025-10',
      lastMonth: '2026-03',
      missingMonths: 2,
    });
    expect(monthsInCoverageYear(coverage, 2025)).toEqual([
      { month: '2025-10', records: 1 },
      { month: '2025-11', records: 2 },
      { month: '2025-12', records: 0 },
    ]);
    expect(monthsInCoverageYear(coverage, 2026)).toEqual([
      { month: '2026-01', records: 1 },
      { month: '2026-02', records: 1 },
      { month: '2026-03', records: 0 },
    ]);
    expect(monthsInCoverageYear(coverage, 2024)).toEqual([]);
    expect(monthsInCoverageYear(coverage, 2027)).toEqual([]);
  });

  it('shows no range for an empty ledger or records entirely in future months', () => {
    expect(monthCoverage({ transactions: [], transfers: [] }, '2026-11-27')).toBeNull();
    expect(
      monthCoverage({ transactions: [entry('2027-01-01')], transfers: [] }, '2026-11-27'),
    ).toBeNull();
  });

  it('counts records in the current month even if their day is later in that month', () => {
    const coverage = monthCoverage(
      { transactions: [entry('2026-11-30')], transfers: [] },
      '2026-11-01',
    )!;
    expect(coverage).toMatchObject({
      firstMonth: '2026-11',
      lastMonth: '2026-11',
      missingMonths: 0,
    });
    expect(monthsInCoverageYear(coverage, 2026)).toEqual([{ month: '2026-11', records: 1 }]);
  });
});
