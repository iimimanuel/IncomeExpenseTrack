import { isForexConversion, periodRange } from '../../../../domain/finance';
import type { Transaction } from '../../../../domain/models';
import { reportingTransactions } from '../../../../domain/deposits';

export function monthlyExpenses(transactions: Transaction[], month: string) {
  const [start, end] = periodRange('monthly', month);
  return reportingTransactions(transactions).filter(
    (row) =>
      row.type === 'expense' && !isForexConversion(row) && row.date >= start && row.date <= end,
  );
}

export function groupSpending(expenses: Transaction[], labelFor: (row: Transaction) => string) {
  const groups = new Map<string, number>();
  for (const row of expenses) {
    const label = labelFor(row);
    groups.set(label, (groups.get(label) ?? 0) + row.amount_fils);
  }
  return [...groups]
    .map(([label, amount]) => ({ label, amount }))
    .sort((a, b) => b.amount - a.amount);
}
