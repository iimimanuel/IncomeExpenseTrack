import type { Tables } from './models';

interface MonthCoverage {
  firstMonth: string;
  lastMonth: string;
  missingMonths: number;
  records: ReadonlyMap<string, number>;
}

const yearOf = (month: string) => Number(month.slice(0, 4));
const monthOf = (month: string) => Number(month.slice(5, 7));

export function monthCoverage(
  { transactions, transfers }: Pick<Tables, 'transactions' | 'transfers'>,
  currentDate: string,
): MonthCoverage | null {
  const lastMonth = currentDate.slice(0, 7);
  let firstMonth: string | undefined;
  const records = new Map<string, number>();
  for (const rows of [transactions, transfers]) {
    for (const row of rows) {
      const month = row.date.slice(0, 7);
      if (month > lastMonth) continue;
      if (firstMonth === undefined || month < firstMonth) firstMonth = month;
      records.set(month, (records.get(month) ?? 0) + 1);
    }
  }
  if (firstMonth === undefined) return null;
  const months =
    (yearOf(lastMonth) - yearOf(firstMonth)) * 12 + monthOf(lastMonth) - monthOf(firstMonth) + 1;
  return { firstMonth, lastMonth, missingMonths: months - records.size, records };
}

export function monthsInCoverageYear(coverage: MonthCoverage, year: number) {
  const { firstMonth, lastMonth, records } = coverage;
  if (year < yearOf(firstMonth) || year > yearOf(lastMonth)) return [];

  const start = year === yearOf(firstMonth) ? monthOf(firstMonth) : 1;
  const end = year === yearOf(lastMonth) ? monthOf(lastMonth) : 12;
  return Array.from({ length: end - start + 1 }, (_, index) => {
    const month = `${String(year).padStart(4, '0')}-${String(start + index).padStart(2, '0')}`;
    return { month, records: records.get(month) ?? 0 };
  });
}
